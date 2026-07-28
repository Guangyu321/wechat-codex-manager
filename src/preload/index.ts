import { contextBridge, ipcRenderer } from "electron";

import type {
  AppConfig,
  EnvironmentCheck,
  LogEntry,
  RuntimeState,
} from "../shared/contracts";
import { IPC, type WechatCodexApi } from "../shared/ipc";

const api: WechatCodexApi = {
  loadConfig: () => ipcRenderer.invoke(IPC.configLoad) as Promise<AppConfig>,
  saveConfig: (config) =>
    ipcRenderer.invoke(IPC.configSave, config) as Promise<AppConfig>,
  importConfig: () =>
    ipcRenderer.invoke(IPC.configImport) as Promise<AppConfig | null>,
  exportConfig: () =>
    ipcRenderer.invoke(IPC.configExport) as Promise<boolean>,
  startDevice: (deviceId) =>
    ipcRenderer.invoke(IPC.deviceStart, deviceId) as Promise<RuntimeState>,
  stopDevice: (deviceId) =>
    ipcRenderer.invoke(IPC.deviceStop, deviceId) as Promise<RuntimeState>,
  reloginDevice: (deviceId) =>
    ipcRenderer.invoke(IPC.deviceRelogin, deviceId) as Promise<RuntimeState>,
  deleteDeviceData: (deviceId) =>
    ipcRenderer.invoke(IPC.deviceDeleteData, deviceId) as Promise<boolean>,
  listRuntime: () =>
    ipcRenderer.invoke(IPC.runtimeList) as Promise<RuntimeState[]>,
  checkEnvironment: (cwd) =>
    ipcRenderer.invoke(IPC.environmentCheck, cwd) as Promise<
      EnvironmentCheck[]
    >,
  listLogs: (deviceId) =>
    ipcRenderer.invoke(IPC.logsList, deviceId) as Promise<LogEntry[]>,
  openLogs: () => ipcRenderer.invoke(IPC.logsOpen) as Promise<string>,
  chooseDirectory: () =>
    ipcRenderer.invoke(IPC.directoryChoose) as Promise<string | null>,
  onRuntimeChanged: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, state: RuntimeState) =>
      listener(state);
    ipcRenderer.on(IPC.runtimeChanged, handler);
    return () => ipcRenderer.removeListener(IPC.runtimeChanged, handler);
  },
  onLogAdded: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, entry: LogEntry) =>
      listener(entry);
    ipcRenderer.on(IPC.logAdded, handler);
    return () => ipcRenderer.removeListener(IPC.logAdded, handler);
  },
};

contextBridge.exposeInMainWorld("wechatCodex", api);
