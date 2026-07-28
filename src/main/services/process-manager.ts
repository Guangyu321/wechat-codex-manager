import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  spawn as nodeSpawn,
  type ChildProcess,
  type SpawnOptions,
} from "node:child_process";

import type {
  DeviceConfig,
  LogEntry,
  RuntimeState,
} from "../../shared/contracts";
import {
  buildWechatAcpCommand,
  type BridgeCommand,
} from "./command-builder";
import { DeviceLogStore } from "./device-log-store";
import { redactLog } from "./log-redactor";
import {
  type ParserEvent,
  WechatOutputParser,
} from "./output-parser";
import { resolveWindowsNodeCli } from "./windows-cli";

export type SpawnFactory = (
  command: string,
  args: string[],
  options: SpawnOptions,
) => ChildProcess;

export interface ProcessManagerDependencies {
  commandFactory?: (
    device: DeviceConfig,
    options?: StartOptions,
  ) => BridgeCommand | Promise<BridgeCommand>;
  spawnFactory?: SpawnFactory;
  logStore?: DeviceLogStore;
  stopTimeoutMs?: number;
  platform?: NodeJS.Platform;
  forceKill?: (pid: number) => Promise<void>;
}

export interface StartOptions {
  forceLogin?: boolean;
}

interface ManagedProcess {
  child: ChildProcess;
  parser: WechatOutputParser;
  expectedStop: boolean;
  exitPromise: Promise<void>;
  resolveExit: () => void;
  qrTimer?: NodeJS.Timeout;
}

export class DeviceProcessManager extends EventEmitter {
  private readonly commandFactory: (
    device: DeviceConfig,
    options?: StartOptions,
  ) => BridgeCommand | Promise<BridgeCommand>;
  private readonly spawnFactory: SpawnFactory;
  private readonly logStore: DeviceLogStore;
  private readonly stopTimeoutMs: number;
  private readonly platform: NodeJS.Platform;
  private readonly forceKill: (pid: number) => Promise<void>;
  private readonly processes = new Map<string, ManagedProcess>();
  private readonly states = new Map<string, RuntimeState>();

  constructor(dependencies: ProcessManagerDependencies = {}) {
    super();
    const platform = dependencies.platform ?? process.platform;
    this.commandFactory =
      dependencies.commandFactory ??
      (async (device, options) => {
        const command = buildWechatAcpCommand(device);
        if (options?.forceLogin) command.args.push("--login");
        if (
          platform === "win32" &&
          command.command.toLocaleLowerCase().endsWith(".cmd")
        ) {
          const resolved = await resolveWindowsNodeCli(
            command.command,
            command.args,
          );
          return { ...command, ...resolved };
        }
        return command;
      });
    this.spawnFactory =
      dependencies.spawnFactory ??
      ((command, args, options) => nodeSpawn(command, args, options));
    this.logStore =
      dependencies.logStore ??
      new DeviceLogStore(join(tmpdir(), "wechat-codex-manager-logs"));
    this.stopTimeoutMs = dependencies.stopTimeoutMs ?? 5_000;
    this.platform = platform;
    this.forceKill =
      dependencies.forceKill ??
      ((pid) => forceKillProcessTree(pid, this.platform));
  }

  async start(
    device: DeviceConfig,
    options: StartOptions = {},
  ): Promise<RuntimeState> {
    if (this.processes.has(device.id)) {
      throw new Error(`设备“${device.name}”已在运行。`);
    }

    this.updateState({
      deviceId: device.id,
      status: "starting",
      startedAt: new Date().toISOString(),
      message: "正在启动 wechat-acp",
    });

    let child: ChildProcess;
    try {
      const command = await this.commandFactory(device, options);
      child = this.spawnFactory(command.command, command.args, {
        env: command.env,
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      const message = errorMessage(error);
      return this.updateState({
        deviceId: device.id,
        status: "error",
        message,
      });
    }

    let resolveExit = () => {};
    const exitPromise = new Promise<void>((resolve) => {
      resolveExit = resolve;
    });
    const managed: ManagedProcess = {
      child,
      parser: new WechatOutputParser(),
      expectedStop: false,
      exitPromise,
      resolveExit,
    };
    this.processes.set(device.id, managed);

    this.updateState({
      deviceId: device.id,
      status: "starting",
      pid: child.pid,
      startedAt: new Date().toISOString(),
      message: "进程已启动，正在等待微信登录",
    });

    child.stdout?.on("data", (chunk: Buffer | string) => {
      this.handleOutput(device.id, managed, chunk.toString(), "info");
    });
    child.stderr?.on("data", (chunk: Buffer | string) => {
      this.handleOutput(device.id, managed, chunk.toString(), "error");
    });
    child.once("error", (error) => {
      this.writeLog(device.id, "error", error.message);
      this.updateState({
        deviceId: device.id,
        status: "error",
        pid: child.pid,
        message: error.message,
      });
    });
    child.once("exit", (code, signal) => {
      this.handleExit(device.id, managed, code, signal);
    });

    return this.state(device.id);
  }

  async stop(deviceId: string): Promise<RuntimeState> {
    const managed = this.processes.get(deviceId);
    if (!managed) {
      return this.updateState({
        deviceId,
        status: "stopped",
        message: "设备未运行",
      });
    }

    managed.expectedStop = true;
    this.updateState({
      ...this.state(deviceId),
      status: "stopping",
      message: "正在停止连接",
    });
    managed.child.kill("SIGTERM");

    const exitedGracefully = await settlesWithin(
      managed.exitPromise,
      this.stopTimeoutMs,
    );
    if (!exitedGracefully) {
      const pid = managed.child.pid;
      if (Number.isSafeInteger(pid) && (pid ?? 0) > 0) {
        await this.forceKill(pid as number);
      }
      await settlesWithin(managed.exitPromise, 2_000);
    }

    if (this.processes.get(deviceId) === managed) {
      this.cleanManagedProcess(deviceId, managed);
      this.updateState({
        deviceId,
        status: "stopped",
        message: "连接已停止",
      });
    }
    return this.state(deviceId);
  }

  async stopAll(): Promise<void> {
    const results = await Promise.allSettled(
      [...this.processes.keys()].map((deviceId) => this.stop(deviceId)),
    );
    const failure = results.find(
      (result): result is PromiseRejectedResult =>
        result.status === "rejected",
    );
    if (failure) throw failure.reason;
  }

  state(deviceId: string): RuntimeState {
    return (
      this.states.get(deviceId) ?? {
        deviceId,
        status: "stopped",
      }
    );
  }

  listStates(): RuntimeState[] {
    return [...this.states.values()];
  }

  runningCount(): number {
    return this.processes.size;
  }

  readLogs(deviceId: string): Promise<LogEntry[]> {
    return this.logStore.readRecent(deviceId);
  }

  private handleOutput(
    deviceId: string,
    managed: ManagedProcess,
    text: string,
    level: LogEntry["level"],
  ): void {
    this.writeLog(deviceId, level, text.trimEnd());
    const events = managed.parser.push(text);
    const hasStatus = events.some((event) => event.type === "status");

    if (hasStatus) {
      this.flushQr(deviceId, managed);
      if (managed.qrTimer) clearTimeout(managed.qrTimer);
      managed.qrTimer = undefined;
    }
    for (const event of events) this.handleParserEvent(deviceId, event);

    if (!hasStatus) {
      if (managed.qrTimer) clearTimeout(managed.qrTimer);
      managed.qrTimer = setTimeout(() => {
        this.flushQr(deviceId, managed);
      }, 120);
    }
  }

  private flushQr(deviceId: string, managed: ManagedProcess): void {
    const event = managed.parser.flushQr();
    if (event) this.handleParserEvent(deviceId, event);
  }

  private handleParserEvent(deviceId: string, event: ParserEvent): void {
    if (event.type === "qr") {
      this.updateState({
        ...this.state(deviceId),
        status: "awaiting_qr",
        qrText: event.qrText,
        message: "请使用微信扫描二维码",
      });
      return;
    }
    if (event.type === "status") {
      const current = this.state(deviceId);
      this.updateState({
        ...current,
        status: event.status,
        message: event.message,
        qrText: event.status === "online" ? undefined : current.qrText,
      });
    }
  }

  private handleExit(
    deviceId: string,
    managed: ManagedProcess,
    code: number | null,
    signal: NodeJS.Signals | null,
  ): void {
    if (managed.qrTimer) clearTimeout(managed.qrTimer);
    this.cleanManagedProcess(deviceId, managed);
    const expected = managed.expectedStop;
    this.updateState({
      deviceId,
      status: expected ? "stopped" : "error",
      message: expected
        ? "连接已停止"
        : `连接进程意外退出（code=${String(code)}, signal=${String(signal)}）`,
    });
    managed.resolveExit();
  }

  private cleanManagedProcess(
    deviceId: string,
    managed: ManagedProcess,
  ): void {
    if (this.processes.get(deviceId) === managed) {
      this.processes.delete(deviceId);
    }
    managed.parser.reset();
  }

  private updateState(state: RuntimeState): RuntimeState {
    this.states.set(state.deviceId, state);
    this.emit("state", state);
    return state;
  }

  private writeLog(
    deviceId: string,
    level: LogEntry["level"],
    message: string,
  ): void {
    if (!message) return;
    const entry: LogEntry = {
      id: randomUUID(),
      deviceId,
      at: new Date().toISOString(),
      level,
      message: redactLog(message),
    };
    this.emit("log", entry);
    void this.logStore.append(entry).catch((error) => {
      this.emit("log-error", error);
    });
  }
}

async function settlesWithin(
  promise: Promise<void>,
  timeoutMs: number,
): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const result = await Promise.race([
    promise.then(() => true),
    new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
    }),
  ]);
  if (timer) clearTimeout(timer);
  return result;
}

function forceKillProcessTree(
  pid: number,
  platform: NodeJS.Platform,
): Promise<void> {
  if (platform !== "win32") {
    try {
      process.kill(pid, "SIGKILL");
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }

  return new Promise((resolve, reject) => {
    const child = nodeSpawn(
      "taskkill.exe",
      ["/PID", String(pid), "/T", "/F"],
      {
        shell: false,
        windowsHide: true,
        stdio: "ignore",
      },
    );
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0 || code === 128) resolve();
      else reject(new Error(`taskkill 退出码：${String(code)}`));
    });
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
