import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  app,
  BrowserWindow,
  Menu,
  nativeImage,
  Tray,
} from "electron";

import type { AppConfig } from "../shared/contracts";
import { registerIpc } from "./ipc";
import { ConfigStore } from "./services/config-store";
import { DeviceLogStore } from "./services/device-log-store";
import { EnvironmentChecker } from "./services/environment";
import { DeviceProcessManager } from "./services/process-manager";

const moduleDirectory = dirname(fileURLToPath(import.meta.url));
let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let cleanupIpc: (() => void) | undefined;
let explicitQuit = false;
let shutdownStarted = false;
let shutdownComplete = false;
let currentConfig: AppConfig;

const configStore = new ConfigStore(app.getPath("userData"));
const logsDirectory = join(app.getPath("userData"), "logs");
const logStore = new DeviceLogStore(logsDirectory);
const processManager = new DeviceProcessManager({ logStore });
const environmentChecker = new EnvironmentChecker();

app.whenReady().then(async () => {
  currentConfig = await configStore.load();
  app.setLoginItemSettings({
    openAtLogin: currentConfig.settings.launchAtLogin,
  });

  createMainWindow();
  createTray();
  await logStore.prune(currentConfig.settings.logRetentionDays);

  if (currentConfig.settings.restoreDevices) {
    const enabled = currentConfig.devices.filter((device) => device.autoStart);
    await Promise.allSettled(
      enabled.map((device) => processManager.start(device)),
    );
  }
});

app.on("activate", () => {
  if (!mainWindow || mainWindow.isDestroyed()) createMainWindow();
  else showMainWindow();
});

app.on("before-quit", (event) => {
  explicitQuit = true;
  if (shutdownComplete) return;
  event.preventDefault();
  if (shutdownStarted) return;
  shutdownStarted = true;
  void processManager.stopAll().finally(() => {
    shutdownComplete = true;
    cleanupIpc?.();
    tray?.destroy();
    app.quit();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && explicitQuit) app.quit();
});

function createMainWindow(): void {
  const window = new BrowserWindow({
    title: "微信 Codex 管理器",
    width: 1180,
    height: 780,
    minWidth: 860,
    minHeight: 620,
    show: false,
    backgroundColor: "#f5f4ef",
    webPreferences: {
      preload: join(moduleDirectory, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow = window;

  cleanupIpc?.();
  cleanupIpc = registerIpc({
    window,
    configStore,
    processManager,
    environmentChecker,
    logsDirectory,
    onConfigSaved: (config) => {
      currentConfig = config;
      refreshTrayMenu();
    },
  });

  window.once("ready-to-show", () => window.show());
  window.on("close", (event) => {
    if (!explicitQuit && currentConfig.settings.minimizeToTray) {
      event.preventDefault();
      window.hide();
    }
  });
  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });

  const developmentUrl = process.env.ELECTRON_RENDERER_URL;
  if (developmentUrl) void window.loadURL(developmentUrl);
  else void window.loadFile(join(moduleDirectory, "../renderer/index.html"));
}

function createTray(): void {
  const icon = nativeImage.createFromDataURL(
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  );
  tray = new Tray(icon);
  tray.setToolTip("微信 Codex 管理器");
  tray.on("double-click", showMainWindow);
  refreshTrayMenu();
}

function refreshTrayMenu(): void {
  if (!tray) return;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "显示主界面", click: showMainWindow },
      {
        label: "启动已启用设备",
        click: () => {
          const devices = currentConfig.devices.filter(
            (device) => device.autoStart,
          );
          void Promise.allSettled(
            devices.map((device) => processManager.start(device)),
          );
        },
      },
      {
        label: "停止全部设备",
        click: () => void processManager.stopAll(),
      },
      { type: "separator" },
      {
        label: "退出",
        click: () => {
          explicitQuit = true;
          app.quit();
        },
      },
    ]),
  );
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  mainWindow.show();
  mainWindow.focus();
}
