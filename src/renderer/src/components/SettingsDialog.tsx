import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";

import type { AppSettings } from "../../../shared/contracts";

export function SettingsDialog({
  open,
  settings,
  onSave,
  onClose,
}: {
  open: boolean;
  settings: AppSettings;
  onSave: (settings: AppSettings) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);
  if (!open) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(draft);
  };
  const toggle = (key: keyof AppSettings, value: boolean | number) =>
    setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <button className="modal-close" type="button" aria-label="关闭" onClick={onClose}>
          <X size={19} />
        </button>
        <p className="eyebrow">程序行为</p>
        <h2 id="settings-title">全局设置</h2>
        <form onSubmit={submit}>
          <div className="settings-list">
            <SettingCheck label="关闭窗口时最小化到托盘" checked={draft.minimizeToTray} onChange={(value) => toggle("minimizeToTray", value)} />
            <SettingCheck label="登录 Windows 时启动本程序" checked={draft.launchAtLogin} onChange={(value) => toggle("launchAtLogin", value)} />
            <SettingCheck label="启动程序后恢复已启用设备" checked={draft.restoreDevices} onChange={(value) => toggle("restoreDevices", value)} />
            <label className="field">
              <span>日志保留天数</span>
              <input type="number" min={1} max={365} value={draft.logRetentionDays} onChange={(event) => toggle("logRetentionDays", Number(event.target.value))} />
            </label>
          </div>
          <div className="modal-actions">
            <button className="button button--quiet" type="button" onClick={onClose}>取消</button>
            <button className="button button--primary" type="submit">保存设置</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function SettingCheck({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="setting-row">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}
