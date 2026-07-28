import { z } from "zod";

import type {
  AppConfig,
  AppSettings,
  DeviceConfig,
} from "./contracts";

export const instanceIdPattern = /^[A-Za-z0-9_-]+$/;

export const deviceConfigSchema = z.object({
  id: z.string().min(1, "设备 ID 不能为空"),
  name: z.string().trim().min(1, "设备名称不能为空").max(80),
  instanceId: z
    .string()
    .min(1, "实例标识不能为空")
    .max(64)
    .regex(instanceIdPattern, "实例标识只能包含字母、数字、下划线和短横线"),
  cwd: z.string().trim().min(1, "Codex 工作目录不能为空"),
  idleTimeoutMinutes: z.number().int().min(0).max(10_080),
  maxSessions: z.number().int().min(1).max(100),
  showThoughts: z.boolean(),
  showDiffs: z.boolean(),
  forwardImages: z.boolean(),
  forwardAudio: z.boolean(),
  forwardResources: z.boolean(),
  autoStart: z.boolean(),
});

export const appSettingsSchema = z.object({
  minimizeToTray: z.boolean().default(true),
  launchAtLogin: z.boolean().default(false),
  restoreDevices: z.boolean().default(false),
  logRetentionDays: z.number().int().min(1).max(365).default(30),
});

export const appConfigSchema = z
  .object({
    version: z.literal(1),
    settings: appSettingsSchema,
    devices: z.array(deviceConfigSchema),
  })
  .superRefine((config, context) => {
    const names = new Set<string>();
    const instanceIds = new Set<string>();

    config.devices.forEach((device, index) => {
      const normalizedName = device.name.toLocaleLowerCase();
      const normalizedInstance = device.instanceId.toLocaleLowerCase();

      if (names.has(normalizedName)) {
        context.addIssue({
          code: "custom",
          message: `设备名称重复：${device.name}`,
          path: ["devices", index, "name"],
        });
      }
      if (instanceIds.has(normalizedInstance)) {
        context.addIssue({
          code: "custom",
          message: `实例标识重复：${device.instanceId}`,
          path: ["devices", index, "instanceId"],
        });
      }

      names.add(normalizedName);
      instanceIds.add(normalizedInstance);
    });
  });

export function defaultAppSettings(): AppSettings {
  return {
    minimizeToTray: true,
    launchAtLogin: false,
    restoreDevices: false,
    logRetentionDays: 30,
  };
}

export function defaultAppConfig(): AppConfig {
  return {
    version: 1,
    settings: defaultAppSettings(),
    devices: [],
  };
}

export function createDefaultDevice(
  name: string,
  instanceId: string,
  cwd: string,
): DeviceConfig {
  return {
    id: globalThis.crypto.randomUUID(),
    name,
    instanceId,
    cwd,
    idleTimeoutMinutes: 1_440,
    maxSessions: 10,
    showThoughts: true,
    showDiffs: false,
    forwardImages: true,
    forwardAudio: true,
    forwardResources: true,
    autoStart: false,
  };
}
