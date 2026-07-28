# 微信 Codex 多设备管理器

一个面向 Windows 的 Electron 桌面管理器，用卡片界面同时管理多个独立的
`wechat-acp + Codex` 连接。每台设备拥有自己的微信登录状态、实例标识、
Codex 项目目录、运行进程和脱敏日志。

## 主要功能

- 图形化添加、编辑、启动、停止和重新登录设备
- 多微信账号、多 Codex 项目并行运行，互不影响
- 在界面中显示微信登录二维码、运行状态和 PID
- 一键检查 Node.js、npm、npx、Codex 登录、Codex ACP、wechat-acp 和项目目录
- 配置导入/导出，便于交付给其他客户；不导出微信令牌、PID 和运行日志
- 日志在写入磁盘前自动隐藏令牌、Bearer 凭据和 OpenAI 风格密钥
- 支持 Windows 托盘、开机启动、设备恢复、日志保留天数
- 可自行编译 NSIS 安装程序和 x64 ZIP 便携包

## 快速开始

请先阅读[用户操作手册](docs/用户操作手册.md)，按其中的“编译前必须安装的软件”
完成 Node.js 20+、Codex CLI 和 Codex 登录。

```powershell
npm install
npm run verify
npm run dev
```

生成 Windows 安装包和便携包：

```powershell
npm run dist:win
```

产物位于 `release/`。完整步骤、首次扫码、多设备配置和交付客户的方法均在
[用户操作手册](docs/用户操作手册.md)；常见错误见[故障排查](docs/故障排查.md)。

## 技术与安全边界

- 桌面端：Electron + React + TypeScript
- 桥接程序固定为 `wechat-acp@0.9.0`
- Codex 代理固定为 `@agentclientprotocol/codex-acp@1.1.7`
- 不使用已弃用的 `@zed-industries/codex-acp`
- 子进程使用参数数组启动，`shell: false`
- Electron 使用 `contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`
- 界面只能调用白名单 IPC，不能执行任意系统命令
- wechat-acp 目前仅处理一对一私聊、忽略群聊，并会自动同意代理权限请求

上游文档：

- [wechat-acp npm](https://www.npmjs.com/package/wechat-acp)
- [formulahendry/wechat-acp](https://github.com/formulahendry/wechat-acp)
- [OpenAI Codex](https://developers.openai.com/codex/)

## 常用开发命令

```powershell
npm run dev        # 开发模式
npm run typecheck  # TypeScript 检查
npm test           # 单元、组件和多进程集成测试
npm run build      # 生产构建
npm run verify     # 类型 + 全部测试 + 生产构建
npm run dist:win   # NSIS 安装包 + x64 ZIP
```

## 目录说明

```text
src/main/       Electron 主进程、配置、环境检测、进程和日志管理
src/preload/    暴露给界面的最小白名单 API
src/renderer/   React 卡片界面、表单、二维码、日志和检测面板
src/shared/     配置模型、类型和 IPC 契约
tests/          主进程、组件和双实例恢复测试
docs/           中文操作与排错文档
```

