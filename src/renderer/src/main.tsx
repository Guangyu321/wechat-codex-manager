import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);

if (!window.wechatCodex) {
  root.render(
    <main className="startup-error">
      <div className="brand-mark">!</div>
      <h1>程序接口加载失败</h1>
      <p>请退出旧版本，重新安装最新构建；若问题仍存在，请查看故障排查文档。</p>
    </main>,
  );
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
