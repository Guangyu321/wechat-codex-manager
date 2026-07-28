import { Plus, Smartphone } from "lucide-react";

export function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <section className="empty-state">
      <div className="empty-state__icon">
        <Smartphone size={34} aria-hidden="true" />
      </div>
      <h2>还没有微信设备</h2>
      <p>添加第一个设备，选择 Codex 项目目录，然后扫码即可连接。</p>
      <button className="button button--primary" type="button" onClick={onAdd}>
        <Plus size={18} aria-hidden="true" />
        添加设备
      </button>
    </section>
  );
}
