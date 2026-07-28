export type DeviceStatus =
  | "stopped"
  | "checking"
  | "starting"
  | "awaiting_qr"
  | "online"
  | "stopping"
  | "error";

export interface DeviceConfig {
  id: string;
  name: string;
  instanceId: string;
  cwd: string;
  idleTimeoutMinutes: number;
  maxSessions: number;
  showThoughts: boolean;
  showDiffs: boolean;
  forwardImages: boolean;
  forwardAudio: boolean;
  forwardResources: boolean;
  autoStart: boolean;
}

export interface AppSettings {
  minimizeToTray: boolean;
  launchAtLogin: boolean;
  restoreDevices: boolean;
  logRetentionDays: number;
}

export interface AppConfig {
  version: 1;
  settings: AppSettings;
  devices: DeviceConfig[];
}

export interface RuntimeState {
  deviceId: string;
  status: DeviceStatus;
  pid?: number;
  startedAt?: string;
  message?: string;
  qrText?: string;
}

export interface LogEntry {
  id: string;
  deviceId: string;
  at: string;
  level: "info" | "warn" | "error";
  message: string;
}

export type EnvironmentCheckId =
  | "node"
  | "npm"
  | "npx"
  | "codex"
  | "codex-login"
  | "codex-acp"
  | "cwd"
  | "wechat-acp";

export interface EnvironmentCheck {
  id: EnvironmentCheckId;
  ok: boolean;
  summary: string;
  detail: string;
  version?: string;
}
