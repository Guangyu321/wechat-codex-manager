import {
  Folder,
  MessageSquareText,
  Pencil,
  Play,
  Square,
  Trash2,
} from "lucide-react";

import type {
  DeviceConfig,
  DeviceStatus,
  RuntimeState,
} from "../../../shared/contracts";

export interface DeviceCardProps {
  device: DeviceConfig;
  runtime: RuntimeState;
  onStart: (deviceId: string) => void;
  onStop: (deviceId: string) => void;
  onEdit: (device: DeviceConfig) => void;
  onLogs: (device: DeviceConfig) => void;
  onDelete: (device: DeviceConfig) => void;
}

const statusLabels: Record<DeviceStatus, string> = {
  stopped: "已停止",
  checking: "检测中",
  starting: "启动中",
  awaiting_qr: "等待扫码",
  online: "在线",
  stopping: "停止中",
  error: "异常",
};

export function DeviceCard({
  device,
  runtime,
  onStart,
  onStop,
  onEdit,
  onLogs,
  onDelete,
}: DeviceCardProps) {
  const running = ["starting", "awaiting_qr", "online", "stopping"].includes(
    runtime.status,
  );
  const busy = runtime.status === "starting" || runtime.status === "stopping";

  return (
    <article className="device-card">
      <div className="device-card__header">
        <div className="device-avatar" aria-hidden="true">
          {device.name.slice(0, 1).toLocaleUpperCase()}
        </div>
        <div className="device-card__title">
          <h2>{device.name}</h2>
          <span className={`status-chip status-chip--${runtime.status}`}>
            <span className="status-dot" />
            {statusLabels[runtime.status]}
          </span>
        </div>
      </div>

      <dl className="device-details">
        <div>
          <dt>实例标识</dt>
          <dd>{device.instanceId}</dd>
        </div>
        <div>
          <dt>
            <Folder size={15} aria-hidden="true" />
            项目目录
          </dt>
          <dd title={device.cwd}>{device.cwd}</dd>
        </div>
        {runtime.pid ? (
          <div>
            <dt>进程 PID</dt>
            <dd>{runtime.pid}</dd>
          </div>
        ) : null}
      </dl>

      <p className="device-message">
        {runtime.message ??
          (device.autoStart ? "已启用自动启动" : "等待手动启动")}
      </p>

      <div className="device-card__actions">
        {running ? (
          <button
            className="button button--danger-soft"
            type="button"
            disabled={busy}
            onClick={() => onStop(device.id)}
          >
            <Square size={16} aria-hidden="true" />
            停止
          </button>
        ) : (
          <button
            className="button button--primary"
            type="button"
            disabled={busy}
            onClick={() => onStart(device.id)}
          >
            <Play size={17} aria-hidden="true" />
            启动
          </button>
        )}
        <button
          className="icon-button"
          type="button"
          aria-label={`查看 ${device.name} 日志`}
          title="查看日志"
          onClick={() => onLogs(device)}
        >
          <MessageSquareText size={18} />
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label={`编辑 ${device.name}`}
          title="编辑设备"
          onClick={() => onEdit(device)}
        >
          <Pencil size={18} />
        </button>
        <button
          className="icon-button icon-button--danger"
          type="button"
          aria-label={`删除 ${device.name}`}
          title="删除设备"
          onClick={() => onDelete(device)}
        >
          <Trash2 size={18} />
        </button>
      </div>
    </article>
  );
}
