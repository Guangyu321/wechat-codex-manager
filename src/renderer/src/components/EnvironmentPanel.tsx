import { useEffect, useState } from "react";
import { CheckCircle2, FolderOpen, RefreshCw, XCircle } from "lucide-react";

import type { EnvironmentCheck } from "../../../shared/contracts";

export function EnvironmentPanel({
  open,
  initialCwd,
  onClose,
}: {
  open: boolean;
  initialCwd: string;
  onClose: () => void;
}) {
  const [cwd, setCwd] = useState(initialCwd);
  const [checks, setChecks] = useState<EnvironmentCheck[]>([]);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (open) setCwd(initialCwd);
  }, [initialCwd, open]);
  if (!open) return null;

  const run = async () => {
    if (!cwd.trim()) return;
    setChecking(true);
    try {
      setChecks(await window.wechatCodex.checkEnvironment(cwd));
    } finally {
      setChecking(false);
    }
  };
  const choose = async () => {
    const selected = await window.wechatCodex.chooseDirectory();
    if (selected) setCwd(selected);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal modal--wide" role="dialog" aria-modal="true" aria-labelledby="environment-title">
        <button className="modal-close" type="button" aria-label="关闭" onClick={onClose}>
          <XCircle size={19} />
        </button>
        <p className="eyebrow">运行准备</p>
        <h2 id="environment-title">环境检测</h2>
        <p className="modal-subtitle">检查本机软件、Codex 登录状态、网络依赖和项目目录。</p>
        <label className="field">
          <span>要检测的项目目录</span>
          <span className="input-with-button">
            <input value={cwd} onChange={(event) => setCwd(event.target.value)} />
            <button className="icon-button" type="button" aria-label="选择检测目录" onClick={() => void choose()}>
              <FolderOpen size={18} />
            </button>
          </span>
        </label>
        <button className="button button--primary panel-run" type="button" disabled={!cwd.trim() || checking} onClick={() => void run()}>
          <RefreshCw size={17} />
          {checking ? "检测中…" : "开始检测"}
        </button>
        <div className="check-list">
          {checks.map((check) => (
            <article className={`check-item ${check.ok ? "check-item--ok" : "check-item--bad"}`} key={check.id}>
              {check.ok ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
              <div>
                <strong>{check.summary}</strong>
                <p>{check.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
