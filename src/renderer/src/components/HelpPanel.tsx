import { X } from "lucide-react";

export function HelpPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="drawer-backdrop" role="presentation">
      <aside className="drawer help-panel" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div className="drawer-header">
          <div>
            <p className="eyebrow">快速上手</p>
            <h2 id="help-title">使用帮助</h2>
          </div>
          <button className="icon-button" type="button" aria-label="关闭帮助" onClick={onClose}><X size={19} /></button>
        </div>
        <section>
          <h3>使用前安装</h3>
          <ol>
            <li>安装 Node.js 20 或更高版本（自带 npm 和 npx）。</li>
            <li>安装 Codex CLI，并在 PowerShell 运行 <code>codex.cmd login</code>。</li>
            <li>确保微信账号支持 iLink Bot API 扫码环境。</li>
          </ol>
        </section>
        <section>
          <h3>首次连接</h3>
          <ol>
            <li>点击“添加设备”，填写唯一实例标识并选择项目目录。</li>
            <li>点击设备卡片上的“启动”，使用微信扫描弹出的二维码。</li>
            <li>向该微信机器人发送私聊消息，验证 Codex 能读取项目。</li>
          </ol>
        </section>
        <section className="warning-box">
          <h3>权限提醒</h3>
          <p>wechat-acp 会自动同意代理的权限请求。请只选择必要的项目子目录，不要把磁盘根目录或包含隐私资料的大目录交给 Codex。</p>
        </section>
        <section>
          <h3>限制</h3>
          <p>仅处理一对一私聊，忽略群聊。MCP 服务器不会通过 wechat-acp 使用。完整编译、安装和排错步骤请查看项目 docs 目录中的中文操作手册。</p>
        </section>
      </aside>
    </div>
  );
}
