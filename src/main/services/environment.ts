import { constants } from "node:fs";
import { access, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

import type {
  EnvironmentCheck,
  EnvironmentCheckId,
} from "../../shared/contracts";
import {
  CODEX_ACP_PACKAGE,
  CODEX_ACP_VERSION,
} from "./command-builder";
import { resolveWindowsNodeCli } from "./windows-cli";

export interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

export type CommandRunner = (
  command: string,
  args: string[],
) => Promise<CommandResult>;

export interface DirectoryResult {
  ok: boolean;
  detail: string;
}

export type DirectoryChecker = (directory: string) => Promise<DirectoryResult>;

export class EnvironmentChecker {
  constructor(
    private readonly run: CommandRunner = runCommand,
    private readonly checkDirectory: DirectoryChecker = inspectDirectory,
    private readonly platform: NodeJS.Platform = process.platform,
  ) {}

  async checkAll(cwd: string): Promise<EnvironmentCheck[]> {
    const commands = commandNames(this.platform);
    const checks = await Promise.all([
      this.checkVersion("node", "Node.js", commands.node, ["--version"], (text) => {
        const major = Number(text.match(/v?(\d+)/)?.[1] ?? 0);
        return major >= 20
          ? undefined
          : "请安装 Node.js 20 或更高版本，然后重新打开本程序。";
      }),
      this.checkVersion("npm", "npm", commands.npm, ["--version"]),
      this.checkVersion("npx", "npx", commands.npx, ["--version"]),
      this.checkVersion("codex", "Codex CLI", commands.codex, ["--version"]),
      this.checkCodexLogin(commands.codex),
      this.checkCodexAcp(commands.npm),
      this.checkWechatAcp(commands.npx),
      this.checkCwd(cwd),
    ]);

    return checks;
  }

  private async checkVersion(
    id: EnvironmentCheckId,
    label: string,
    command: string,
    args: string[],
    validate?: (output: string) => string | undefined,
  ): Promise<EnvironmentCheck> {
    try {
      const result = await this.run(command, args);
      const output = combinedOutput(result);
      const validationError = result.code === 0 ? validate?.(output) : undefined;
      const ok = result.code === 0 && !validationError;

      return {
        id,
        ok,
        summary: ok ? `${label} 可用` : `${label} 不可用`,
        detail:
          validationError ??
          (ok
            ? output || "命令执行成功"
            : output || `请安装或修复 ${label}，并确保它已加入 PATH。`),
      };
    } catch (error) {
      return failedCommandCheck(id, label, error);
    }
  }

  private async checkCodexLogin(command: string): Promise<EnvironmentCheck> {
    try {
      const result = await this.run(command, ["login", "status"]);
      const output = combinedOutput(result);
      const ok =
        result.code === 0 &&
        /logged in|chatgpt|api key/i.test(output) &&
        !/not logged in/i.test(output);

      return {
        id: "codex-login",
        ok,
        summary: ok ? "Codex 已登录" : "Codex 未登录",
        detail: ok
          ? output
          : "请在 PowerShell 中运行 codex.cmd login，按提示登录 ChatGPT。",
      };
    } catch (error) {
      return failedCommandCheck("codex-login", "Codex 登录状态", error);
    }
  }

  private async checkWechatAcp(command: string): Promise<EnvironmentCheck> {
    try {
      const result = await this.run(command, [
        "-y",
        "wechat-acp@0.9.0",
        "--version",
      ]);
      const output = combinedOutput(result);
      const ok = result.code === 0;

      return {
        id: "wechat-acp",
        ok,
        summary: ok ? "wechat-acp 0.9.0 可用" : "wechat-acp 下载失败",
        detail: ok
          ? output || "wechat-acp@0.9.0 可运行"
          : output || "请检查 npm 网络或镜像设置后重试。",
      };
    } catch (error) {
      return failedCommandCheck("wechat-acp", "wechat-acp 0.9.0", error);
    }
  }

  private async checkCodexAcp(command: string): Promise<EnvironmentCheck> {
    try {
      const result = await this.run(command, [
        "view",
        CODEX_ACP_PACKAGE,
        "version",
        "--json",
        "--cache",
        join(tmpdir(), "wechat-codex-manager-npm-cache"),
      ]);
      const output = combinedOutput(result);
      const reportedVersion = parseNpmVersion(result.stdout);
      const ok =
        result.code === 0 && reportedVersion === CODEX_ACP_VERSION;

      return {
        id: "codex-acp",
        ok,
        summary: ok
          ? `Codex ACP ${CODEX_ACP_VERSION} 可用`
          : "Codex ACP 下载失败",
        detail: ok
          ? `${CODEX_ACP_PACKAGE} 可从 npm 获取`
          : output || "请检查 npm 网络或镜像设置后重试。",
      };
    } catch (error) {
      return failedCommandCheck(
        "codex-acp",
        `Codex ACP ${CODEX_ACP_VERSION}`,
        error,
      );
    }
  }

  private async checkCwd(cwd: string): Promise<EnvironmentCheck> {
    const result = await this.checkDirectory(cwd);
    return {
      id: "cwd",
      ok: result.ok,
      summary: result.ok ? "项目目录可用" : "项目目录不可用",
      detail: result.detail,
    };
  }
}

export async function runCommand(
  command: string,
  args: string[],
): Promise<CommandResult> {
  const resolved =
    process.platform === "win32" && command.toLocaleLowerCase().endsWith(".cmd")
      ? await resolveWindowsNodeCli(command, args)
      : { command, args };
  return spawnCommand(resolved.command, resolved.args);
}

function spawnCommand(
  command: string,
  args: string[],
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      child.kill();
      if (!settled) {
        settled = true;
        reject(new Error(`命令执行超时：${command}`));
      }
    }, 10_000);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ code, stdout, stderr });
      }
    });
  });
}

async function inspectDirectory(directory: string): Promise<DirectoryResult> {
  try {
    const metadata = await stat(directory);
    if (!metadata.isDirectory()) {
      return { ok: false, detail: "所选路径不是文件夹。" };
    }
    await access(directory, constants.R_OK | constants.W_OK);
    return { ok: true, detail: `目录可读写：${directory}` };
  } catch {
    return {
      ok: false,
      detail: `目录不存在或不可读写：${directory}`,
    };
  }
}

function commandNames(platform: NodeJS.Platform): {
  node: string;
  npm: string;
  npx: string;
  codex: string;
} {
  if (platform === "win32") {
    return {
      node: "node.exe",
      npm: "npm.cmd",
      npx: "npx.cmd",
      codex: "codex.cmd",
    };
  }
  return { node: "node", npm: "npm", npx: "npx", codex: "codex" };
}

function combinedOutput(result: CommandResult): string {
  return [result.stdout, result.stderr]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");
}

function parseNpmVersion(stdout: string): string | undefined {
  const value = stdout.trim();
  if (!value) return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === "string" ? parsed : undefined;
  } catch {
    return value;
  }
}

function failedCommandCheck(
  id: EnvironmentCheckId,
  label: string,
  error: unknown,
): EnvironmentCheck {
  const message = error instanceof Error ? error.message : String(error);
  return {
    id,
    ok: false,
    summary: `${label} 不可用`,
    detail: `${message}。请确认 ${label} 已安装并加入 PATH。`,
  };
}
