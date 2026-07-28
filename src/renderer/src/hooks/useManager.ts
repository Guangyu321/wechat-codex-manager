import { useCallback, useEffect, useMemo, useState } from "react";

import type {
  AppConfig,
  DeviceConfig,
  RuntimeState,
} from "../../../shared/contracts";

export function useManager() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [runtimeByDevice, setRuntimeByDevice] = useState<
    Record<string, RuntimeState>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    const unsubscribe = window.wechatCodex.onRuntimeChanged((state) => {
      setRuntimeByDevice((current) => ({
        ...current,
        [state.deviceId]: state,
      }));
    });

    void Promise.all([
      window.wechatCodex.loadConfig(),
      window.wechatCodex.listRuntime(),
    ])
      .then(([loadedConfig, states]) => {
        if (!active) return;
        setConfig(loadedConfig);
        setRuntimeByDevice(
          Object.fromEntries(states.map((state) => [state.deviceId, state])),
        );
      })
      .catch((reason) => {
        if (active) setError(toMessage(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const run = useCallback(async <T,>(action: () => Promise<T>) => {
    setError(undefined);
    try {
      return await action();
    } catch (reason) {
      setError(toMessage(reason));
      throw reason;
    }
  }, []);

  const start = useCallback(
    (deviceId: string) => run(() => window.wechatCodex.startDevice(deviceId)),
    [run],
  );
  const stop = useCallback(
    (deviceId: string) => run(() => window.wechatCodex.stopDevice(deviceId)),
    [run],
  );
  const relogin = useCallback(
    (deviceId: string) =>
      run(() => window.wechatCodex.reloginDevice(deviceId)),
    [run],
  );
  const saveDevice = useCallback(
    async (device: DeviceConfig) => {
      if (!config) throw new Error("配置尚未载入。");
      const exists = config.devices.some((item) => item.id === device.id);
      const next: AppConfig = {
        ...config,
        devices: exists
          ? config.devices.map((item) => (item.id === device.id ? device : item))
          : [...config.devices, device],
      };
      const saved = await run(() => window.wechatCodex.saveConfig(next));
      setConfig(saved);
      return saved;
    },
    [config, run],
  );
  const deleteDevice = useCallback(
    async (deviceId: string) => {
      if (!config) throw new Error("配置尚未载入。");
      await stop(deviceId);
      const saved = await run(() =>
        window.wechatCodex.saveConfig({
          ...config,
          devices: config.devices.filter((item) => item.id !== deviceId),
        }),
      );
      setConfig(saved);
      setRuntimeByDevice((current) => {
        const next = { ...current };
        delete next[deviceId];
        return next;
      });
      return saved;
    },
    [config, run, stop],
  );
  const saveSettings = useCallback(
    async (settings: AppConfig["settings"]) => {
      if (!config) throw new Error("配置尚未载入。");
      const saved = await run(() =>
        window.wechatCodex.saveConfig({ ...config, settings }),
      );
      setConfig(saved);
      return saved;
    },
    [config, run],
  );
  const importConfig = useCallback(async () => {
    const imported = await run(() => window.wechatCodex.importConfig());
    if (imported) setConfig(imported);
    return imported;
  }, [run]);

  const runtimes = useMemo(
    () =>
      Object.fromEntries(
        (config?.devices ?? []).map((device) => [
          device.id,
          runtimeByDevice[device.id] ?? {
            deviceId: device.id,
            status: "stopped",
          },
        ]),
      ),
    [config, runtimeByDevice],
  );

  return {
    config,
    runtimes,
    loading,
    error,
    clearError: () => setError(undefined),
    start,
    stop,
    relogin,
    saveDevice,
    deleteDevice,
    saveSettings,
    importConfig,
    exportConfig: () => run(() => window.wechatCodex.exportConfig()),
  };
}

function toMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}
