import { useEffect, useMemo, useState } from "react";
import { Copy, FolderOpen, RefreshCw, X } from "lucide-react";

import type { DeviceConfig, LogEntry } from "../../../shared/contracts";

export function LogsDrawer({
  open,
  device,
  onClose,
}: {
  open: boolean;
  device?: DeviceConfig;
  onClose: () => void;
}) {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [level, setLevel] = useState<"all" | LogEntry["level"]>("all");

  useEffect(() => {
    if (!open || !device) return;
    let active = true;
    void window.wechatCodex.listLogs(device.id).then((loaded) => {
      if (active) setEntries(loaded.slice(-2_000));
    });
    const unsubscribe = window.wechatCodex.onLogAdded((entry) => {
      if (entry.deviceId !== device.id) return;
      setEntries((current) => [...current, entry].slice(-2_000));
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [device, open]);

  const visible = useMemo(
    () =>
      level === "all"
        ? entries
        : entries.filter((entry) => entry.level === level),
    [entries, level],
  );
  if (!open || !device) return null;

  const refresh = () =>
    void window.wechatCodex
      .listLogs(device.id)
      .then((loaded) => setEntries(loaded.slice(-2_000)));
  const copy = () => {
    const text = visible
      .map((entry) => `${entry.at} [${entry.level}] ${entry.message}`)
      .join("\n");
    void navigator.clipboard?.writeText(text);
  };

  return (
    <div className="drawer-backdrop" role="presentation">
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="logs-title"
      >
        <div className="drawer-header">
          <div>
            <p className="eyebrow">脱敏诊断</p>
            <h2 id="logs-title">{device.name} 日志</h2>
          </div>
          <button className="icon-button" type="button" aria-label="关闭日志" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <div className="log-toolbar">
          <select
            aria-label="日志级别"
            value={level}
            onChange={(event) =>
              setLevel(event.target.value as typeof level)
            }
          >
            <option value="all">全部级别</option>
            <option value="info">信息</option>
            <option value="warn">警告</option>
            <option value="error">错误</option>
          </select>
          <button className="icon-button" type="button" aria-label="刷新日志" onClick={refresh}>
            <RefreshCw size={17} />
          </button>
          <button className="icon-button" type="button" aria-label="复制日志" onClick={copy}>
            <Copy size={17} />
          </button>
          <button
            className="icon-button"
            type="button"
            aria-label="打开日志目录"
            onClick={() => void window.wechatCodex.openLogs()}
          >
            <FolderOpen size={17} />
          </button>
        </div>
        <div className="log-list" aria-live="polite">
          {visible.length ? (
            visible.map((entry) => (
              <div className={`log-entry log-entry--${entry.level}`} key={entry.id}>
                <time>{new Date(entry.at).toLocaleTimeString()}</time>
                <span>{entry.level.toUpperCase()}</span>
                <pre>{entry.message}</pre>
              </div>
            ))
          ) : (
            <p className="panel-empty">暂无日志。启动设备后会在这里显示。</p>
          )}
        </div>
      </aside>
    </div>
  );
}
