import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";

import {
  app,
  dialog,
  ipcMain,
  shell,
  type BrowserWindow,
  type IpcMainInvokeEvent,
} from "electron";
import { z } from "zod";

import { IPC } from "../shared/ipc";
import type { AppConfig } from "../shared/contracts";
import { appConfigSchema } from "../shared/schemas";
import { ConfigStore } from "./services/config-store";
import { EnvironmentChecker } from "./services/environment";
import { DeviceProcessManager } from "./services/process-manager";

export interface IpcDependencies {
  window: BrowserWindow;
  configStore: ConfigStore;
  processManager: DeviceProcessManager;
  environmentChecker: EnvironmentChecker;
  logsDirectory: string;
  onConfigSaved?: (config: AppConfig) => void;
}

const nonEmptyString = z.string().trim().min(1);

export function registerIpc(dependencies: IpcDependencies): () => void {
  const {
    window,
    configStore,
    processManager,
    environmentChecker,
    logsDirectory,
  } = dependencies;

  const handle = <TArgs extends unknown[], TResult>(
    channel: string,
    listener: (
      event: IpcMainInvokeEvent,
      ...args: TArgs
    ) => Promise<TResult> | TResult,
  ): void => {
    ipcMain.handle(channel, (event, ...args: TArgs) => {
      assertTrustedSender(event, window);
      return listener(event, ...args);
    });
  };

  handle(IPC.configLoad, () => configStore.load());
  handle(IPC.configSave, async (_event, input: unknown) => {
    const config = appConfigSchema.parse(input);
    const saved = await configStore.save(config);
    app.setLoginItemSettings({ openAtLogin: saved.settings.launchAtLogin });
    dependencies.onConfigSaved?.(saved);
    return saved;
  });
  handle(IPC.configImport, async () => {
    const selection = await dialog.showOpenDialog(window, {
      title: "导入设备配置",
      properties: ["openFile"],
      filters: [{ name: "JSON 配置", extensions: ["json"] }],
    });
    if (selection.canceled || !selection.filePaths[0]) return null;
    const source = await readFile(selection.filePaths[0], "utf8");
    const imported = await configStore.importJson(source);
    app.setLoginItemSettings({
      openAtLogin: imported.settings.launchAtLogin,
    });
    dependencies.onConfigSaved?.(imported);
    return imported;
  });
  handle(IPC.configExport, async () => {
    const selection = await dialog.showSaveDialog(window, {
      title: "导出设备配置",
      defaultPath: "wechat-codex-manager-config.json",
      filters: [{ name: "JSON 配置", extensions: ["json"] }],
    });
    if (selection.canceled || !selection.filePath) return false;
    await writeFile(selection.filePath, await configStore.exportJson(), "utf8");
    return true;
  });

  handle(IPC.deviceStart, async (_event, input: unknown) => {
    const device = await findDevice(configStore, nonEmptyString.parse(input));
    return processManager.start(device);
  });
  handle(IPC.deviceStop, (_event, input: unknown) =>
    processManager.stop(nonEmptyString.parse(input)),
  );
  handle(IPC.deviceRelogin, async (_event, input: unknown) => {
    const device = await findDevice(configStore, nonEmptyString.parse(input));
    await processManager.stop(device.id);
    return processManager.start(device, { forceLogin: true });
  });
  handle(IPC.deviceDeleteData, async (_event, input: unknown) => {
    const device = await findDevice(configStore, nonEmptyString.parse(input));
    await processManager.stop(device.id);
    const instancesRoot = resolve(homedir(), ".wechat-acp", "instances");
    const target = resolve(instancesRoot, device.instanceId);
    if (dirname(target) !== instancesRoot) {
      throw new Error("拒绝删除实例目录之外的数据。");
    }
    try {
      await access(target);
    } catch {
      return false;
    }
    await shell.trashItem(target);
    return true;
  });

  handle(IPC.runtimeList, () => processManager.listStates());
  handle(IPC.environmentCheck, (_event, input: unknown) =>
    environmentChecker.checkAll(nonEmptyString.parse(input)),
  );
  handle(IPC.logsList, (_event, input: unknown) =>
    processManager.readLogs(nonEmptyString.parse(input)),
  );
  handle(IPC.logsOpen, async () => {
    await mkdir(logsDirectory, { recursive: true });
    return shell.openPath(logsDirectory);
  });
  handle(IPC.directoryChoose, async () => {
    const selection = await dialog.showOpenDialog(window, {
      title: "选择 Codex 项目目录",
      properties: ["openDirectory", "createDirectory"],
    });
    return selection.canceled ? null : (selection.filePaths[0] ?? null);
  });

  const onState = (state: unknown) => {
    if (!window.isDestroyed()) {
      window.webContents.send(IPC.runtimeChanged, state);
    }
  };
  const onLog = (entry: unknown) => {
    if (!window.isDestroyed()) {
      window.webContents.send(IPC.logAdded, entry);
    }
  };
  processManager.on("state", onState);
  processManager.on("log", onLog);

  return () => {
    for (const channel of Object.values(IPC)) {
      if (channel === IPC.runtimeChanged || channel === IPC.logAdded) continue;
      ipcMain.removeHandler(channel);
    }
    processManager.off("state", onState);
    processManager.off("log", onLog);
  };
}

async function findDevice(store: ConfigStore, deviceId: string) {
  const config = await store.load();
  const device = config.devices.find((candidate) => candidate.id === deviceId);
  if (!device) throw new Error("找不到指定设备，请刷新后重试。");
  return device;
}

function assertTrustedSender(
  event: IpcMainInvokeEvent,
  window: BrowserWindow,
): void {
  if (event.sender.id !== window.webContents.id) {
    throw new Error("拒绝来自未知页面的请求。");
  }
}
