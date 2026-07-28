import { useState } from "react";
import {
  CircleHelp,
  Download,
  Plus,
  Settings,
  ShieldCheck,
  Upload,
} from "lucide-react";

import type { DeviceConfig } from "../../shared/contracts";
import { DeviceCard } from "./components/DeviceCard";
import { DeviceFormDialog } from "./components/DeviceFormDialog";
import { EmptyState } from "./components/EmptyState";
import { EnvironmentPanel } from "./components/EnvironmentPanel";
import { HelpPanel } from "./components/HelpPanel";
import { LogsDrawer } from "./components/LogsDrawer";
import { QrDialog } from "./components/QrDialog";
import { SettingsDialog } from "./components/SettingsDialog";
import { useManager } from "./hooks/useManager";

export default function App() {
  const manager = useManager();
  const [notice, setNotice] = useState<string>();
  const [editingDevice, setEditingDevice] = useState<DeviceConfig | "new">();
  const [logsDevice, setLogsDevice] = useState<DeviceConfig>();
  const [environmentOpen, setEnvironmentOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  if (manager.loading || !manager.config) {
    return (
      <main className="loading-screen">
        <div className="brand-mark">微</div>
        <p>正在载入设备配置…</p>
      </main>
    );
  }

  const devices = manager.config.devices;
  const onlineCount = devices.filter(
    (device) => manager.runtimes[device.id]?.status === "online",
  ).length;
  const qrDevice = devices.find((device) => {
    const runtime = manager.runtimes[device.id];
    return runtime?.status === "awaiting_qr" && runtime.qrText;
  });
  const deleteDevice = async (device: DeviceConfig) => {
    if (!window.confirm(`确定从管理器删除设备“${device.name}”吗？`)) return;
    if (
      window.confirm(
        "是否同时把该实例的微信登录数据移入系统回收站？\n选择“取消”只删除管理器配置。",
      )
    ) {
      await window.wechatCodex.deleteDeviceData(device.id);
    }
    await manager.deleteDevice(device.id);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            微
          </div>
          <div>
            <h1>微信 Codex 管理器</h1>
            <p>本机多设备连接中心</p>
          </div>
        </div>
        <nav className="header-actions" aria-label="全局操作">
          <button
            className="button button--quiet"
            type="button"
            onClick={() => void manager.importConfig()}
          >
            <Download size={17} />
            导入
          </button>
          <button
            className="button button--quiet"
            type="button"
            onClick={() => void manager.exportConfig()}
          >
            <Upload size={17} />
            导出
          </button>
          <button
            className="icon-button"
            type="button"
            aria-label="环境检测"
            onClick={() => setEnvironmentOpen(true)}
          >
            <ShieldCheck size={19} />
          </button>
          <button
            className="icon-button"
            type="button"
            aria-label="设置"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={19} />
          </button>
          <button
            className="icon-button"
            type="button"
            aria-label="帮助"
            onClick={() => setHelpOpen(true)}
          >
            <CircleHelp size={19} />
          </button>
        </nav>
      </header>

      <main className="main-content">
        <section className="dashboard-heading">
          <div>
            <p className="eyebrow">设备总览</p>
            <h2>连接设备</h2>
            <p>
              共 {devices.length} 台设备，{onlineCount} 台在线
            </p>
          </div>
          <button
            className="button button--primary"
            type="button"
            onClick={() => setEditingDevice("new")}
          >
            <Plus size={18} />
            添加设备
          </button>
        </section>

        {manager.error ? (
          <div className="alert alert--error" role="alert">
            <span>{manager.error}</span>
            <button type="button" onClick={manager.clearError}>
              关闭
            </button>
          </div>
        ) : null}
        {notice ? (
          <div className="alert" role="status">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(undefined)}>
              知道了
            </button>
          </div>
        ) : null}

        {devices.length === 0 ? (
          <EmptyState onAdd={() => setEditingDevice("new")} />
        ) : (
          <section className="device-grid" aria-label="微信设备">
            {devices.map((device) => (
              <DeviceCard
                key={device.id}
                device={device}
                runtime={manager.runtimes[device.id]}
                onStart={(id) => void manager.start(id)}
                onStop={(id) => void manager.stop(id)}
                onEdit={setEditingDevice}
                onLogs={setLogsDevice}
                onDelete={(item) => void deleteDevice(item)}
              />
            ))}
          </section>
        )}
      </main>

      <DeviceFormDialog
        open={Boolean(editingDevice)}
        device={
          editingDevice && editingDevice !== "new"
            ? editingDevice
            : undefined
        }
        existingDevices={devices}
        onCancel={() => setEditingDevice(undefined)}
        onSave={(device) => {
          void manager.saveDevice(device).then(() => {
            setEditingDevice(undefined);
            setNotice(`设备“${device.name}”已保存。`);
          });
        }}
      />
      <QrDialog
        open={Boolean(qrDevice)}
        deviceName={qrDevice?.name ?? ""}
        qrText={qrDevice ? manager.runtimes[qrDevice.id]?.qrText : undefined}
        status={
          qrDevice
            ? manager.runtimes[qrDevice.id]?.status
            : "stopped"
        }
        onCancel={() => {
          if (qrDevice) void manager.stop(qrDevice.id);
        }}
        onRefresh={() => {
          if (qrDevice) void manager.relogin(qrDevice.id);
        }}
      />
      <LogsDrawer
        open={Boolean(logsDevice)}
        device={logsDevice}
        onClose={() => setLogsDevice(undefined)}
      />
      <EnvironmentPanel
        open={environmentOpen}
        initialCwd={devices[0]?.cwd ?? ""}
        onClose={() => setEnvironmentOpen(false)}
      />
      <SettingsDialog
        open={settingsOpen}
        settings={manager.config.settings}
        onClose={() => setSettingsOpen(false)}
        onSave={(settings) => {
          void manager.saveSettings(settings).then(() => {
            setSettingsOpen(false);
            setNotice("全局设置已保存。");
          });
        }}
      />
      <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
