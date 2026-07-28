import { RefreshCw, X } from "lucide-react";

import type { DeviceStatus } from "../../../shared/contracts";
import { TerminalQr } from "./TerminalQr";

export interface QrDialogProps {
  open: boolean;
  deviceName: string;
  qrText?: string;
  status: DeviceStatus;
  onCancel: () => void;
  onRefresh: () => void;
}

export function QrDialog({
  open,
  deviceName,
  qrText,
  status,
  onCancel,
  onRefresh,
}: QrDialogProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="modal qr-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-title"
      >
        <button
          className="modal-close"
          type="button"
          aria-label="关闭"
          onClick={onCancel}
        >
          <X size={19} />
        </button>
        <p className="eyebrow">微信登录</p>
        <h2 id="qr-title">请使用微信扫码</h2>
        <p className="modal-subtitle">
          正在连接“{deviceName}”。扫码后请在微信中确认登录。
        </p>
        <div className="qr-frame">
          {qrText ? (
            <TerminalQr qrText={qrText} />
          ) : (
            <div className="qr-loading">正在生成二维码…</div>
          )}
        </div>
        <p className="qr-status">
          {status === "online" ? "登录成功" : "二维码过期时请点击重新获取"}
        </p>
        <div className="modal-actions">
          <button className="button button--quiet" type="button" onClick={onCancel}>
            取消连接
          </button>
          <button
            className="button button--primary"
            type="button"
            onClick={onRefresh}
          >
            <RefreshCw size={17} />
            重新获取
          </button>
        </div>
      </section>
    </div>
  );
}
