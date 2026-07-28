import { useEffect, useState, type FormEvent } from "react";
import { FolderOpen, X } from "lucide-react";

import type { DeviceConfig } from "../../../shared/contracts";
import {
  createDefaultDevice,
  deviceConfigSchema,
} from "../../../shared/schemas";

export interface DeviceFormDialogProps {
  open: boolean;
  device?: DeviceConfig;
  existingDevices: DeviceConfig[];
  onSave: (device: DeviceConfig) => void;
  onCancel: () => void;
}

export function DeviceFormDialog({
  open,
  device,
  existingDevices,
  onSave,
  onCancel,
}: DeviceFormDialogProps) {
  const [draft, setDraft] = useState<DeviceConfig>(() => newDraft());
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (open) {
      setDraft(device ? { ...device } : newDraft());
      setError(undefined);
    }
  }, [device, open]);

  if (!open) return null;

  const update = <K extends keyof DeviceConfig>(
    key: K,
    value: DeviceConfig[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      setError("设备名称不能为空。");
      return;
    }
    const duplicate = existingDevices.some(
      (item) =>
        item.id !== draft.id &&
        item.instanceId.toLocaleLowerCase() ===
          draft.instanceId.trim().toLocaleLowerCase(),
    );
    if (duplicate) {
      setError("实例标识已被使用，请换一个。");
      return;
    }
    if (!draft.cwd.trim()) {
      setError("Codex 项目目录不能为空。");
      return;
    }

    const result = deviceConfigSchema.safeParse({
      ...draft,
      name: draft.name.trim(),
      instanceId: draft.instanceId.trim(),
      cwd: draft.cwd.trim(),
    });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "设备配置无效。");
      return;
    }
    setError(undefined);
    onSave(result.data);
  };

  const chooseDirectory = async () => {
    const selected = await window.wechatCodex.chooseDirectory();
    if (selected) update("cwd", selected);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="modal modal--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-form-title"
      >
        <button
          className="modal-close"
          type="button"
          aria-label="关闭"
          onClick={onCancel}
        >
          <X size={19} />
        </button>
        <p className="eyebrow">{device ? "编辑连接" : "新建连接"}</p>
        <h2 id="device-form-title">{device ? "编辑设备" : "添加微信设备"}</h2>
        <p className="modal-subtitle">
          每台设备使用独立实例标识、微信登录状态和 Codex 项目目录。
        </p>

        <form onSubmit={submit}>
          <div className="form-grid">
            <label className="field">
              <span>设备名称</span>
              <input
                aria-label="设备名称"
                value={draft.name}
                placeholder="例如：客服微信"
                onChange={(event) => update("name", event.target.value)}
              />
            </label>
            <label className="field">
              <span>实例标识</span>
              <input
                aria-label="实例标识"
                value={draft.instanceId}
                placeholder="例如：customer"
                onChange={(event) => update("instanceId", event.target.value)}
              />
              <small>只可使用字母、数字、下划线和短横线</small>
            </label>
            <label className="field field--full">
              <span>Codex 项目目录</span>
              <span className="input-with-button">
                <input
                  aria-label="Codex 项目目录"
                  value={draft.cwd}
                  placeholder="选择允许 Codex 操作的项目文件夹"
                  onChange={(event) => update("cwd", event.target.value)}
                />
                <button
                  className="icon-button"
                  type="button"
                  aria-label="选择项目目录"
                  onClick={() => void chooseDirectory()}
                >
                  <FolderOpen size={18} />
                </button>
              </span>
            </label>
            <label className="field">
              <span>会话空闲超时（分钟）</span>
              <input
                type="number"
                min={0}
                max={10_080}
                value={draft.idleTimeoutMinutes}
                onChange={(event) =>
                  update("idleTimeoutMinutes", Number(event.target.value))
                }
              />
            </label>
            <label className="field">
              <span>最大并发会话</span>
              <input
                type="number"
                min={1}
                max={100}
                value={draft.maxSessions}
                onChange={(event) =>
                  update("maxSessions", Number(event.target.value))
                }
              />
            </label>
          </div>

          <fieldset className="switch-grid">
            <legend>消息与启动选项</legend>
            <Check
              label="转发思考过程"
              checked={draft.showThoughts}
              onChange={(value) => update("showThoughts", value)}
            />
            <Check
              label="转发文件差异"
              checked={draft.showDiffs}
              onChange={(value) => update("showDiffs", value)}
            />
            <Check
              label="转发图片"
              checked={draft.forwardImages}
              onChange={(value) => update("forwardImages", value)}
            />
            <Check
              label="转发音频"
              checked={draft.forwardAudio}
              onChange={(value) => update("forwardAudio", value)}
            />
            <Check
              label="转发资源"
              checked={draft.forwardResources}
              onChange={(value) => update("forwardResources", value)}
            />
            <Check
              label="程序启动时启用"
              checked={draft.autoStart}
              onChange={(value) => update("autoStart", value)}
            />
          </fieldset>

          {error ? (
            <div className="form-error" role="alert">
              {error}
            </div>
          ) : null}
          <div className="modal-actions">
            <button className="button button--quiet" type="button" onClick={onCancel}>
              取消
            </button>
            <button className="button button--primary" type="submit">
              保存设备
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="check-field">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

function newDraft(): DeviceConfig {
  return createDefaultDevice("", "", "");
}
