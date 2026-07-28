import type {
  AppConfig,
  EnvironmentCheck,
  LogEntry,
  RuntimeState,
} from "./contracts";

export const IPC = {
  configLoad: "config:load",
  configSave: "config:save",
  configImport: "config:import",
  configExport: "config:export",
  deviceStart: "device:start",
  deviceStop: "device:stop",
  deviceRelogin: "device:relogin",
  deviceDeleteData: "device:delete-data",
  runtimeList: "runtime:list",
  environmentCheck: "environment:check",
  logsList: "logs:list",
  logsOpen: "logs:open",
  directoryChoose: "directory:choose",
  runtimeChanged: "runtime:changed",
  logAdded: "log:added",
} as const;

export interface WechatCodexApi {
  loadConfig(): Promise<AppConfig>;
  saveConfig(config: AppConfig): Promise<AppConfig>;
  importConfig(): Promise<AppConfig | null>;
  exportConfig(): Promise<boolean>;
  startDevice(deviceId: string): Promise<RuntimeState>;
  stopDevice(deviceId: string): Promise<RuntimeState>;
  reloginDevice(deviceId: string): Promise<RuntimeState>;
  deleteDeviceData(deviceId: string): Promise<boolean>;
  listRuntime(): Promise<RuntimeState[]>;
  checkEnvironment(cwd: string): Promise<EnvironmentCheck[]>;
  listLogs(deviceId: string): Promise<LogEntry[]>;
  openLogs(): Promise<string>;
  chooseDirectory(): Promise<string | null>;
  onRuntimeChanged(listener: (state: RuntimeState) => void): () => void;
  onLogAdded(listener: (entry: LogEntry) => void): () => void;
}
