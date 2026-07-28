import type { DeviceStatus } from "../../shared/contracts";

export type ParserEvent =
  | { type: "qr"; qrText: string }
  | { type: "status"; status: DeviceStatus; message: string }
  | { type: "log"; level: "info" | "warn" | "error"; message: string };

const ANSI_SEQUENCE = /\u001B(?:[@-_][0-?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001B\\))/g;

export class WechatOutputParser {
  private pending = "";
  private collectingQr = false;
  private qrLines: string[] = [];

  push(chunk: string): ParserEvent[] {
    const clean = stripAnsi(chunk);
    const parts = `${this.pending}${clean}`.split("\n");
    this.pending = parts.pop() ?? "";
    const events: ParserEvent[] = [];

    for (const part of parts) {
      const line = part.endsWith("\r") ? part.slice(0, -1) : part;
      const event = this.parseKnownLine(line);
      if (event === null) {
        continue;
      }
      if (event) {
        events.push(event);
      } else if (this.collectingQr) {
        this.qrLines.push(line);
      } else if (line.trim()) {
        events.push({ type: "log", level: "info", message: line });
      }
    }

    return events;
  }

  flushQr(): ParserEvent | undefined {
    while (this.qrLines[0] === "") this.qrLines.shift();
    while (this.qrLines.at(-1) === "") this.qrLines.pop();
    if (this.qrLines.length === 0) return undefined;

    const qrText = this.qrLines.join("\n");
    this.qrLines = [];
    return { type: "qr", qrText };
  }

  reset(): void {
    this.pending = "";
    this.collectingQr = false;
    this.qrLines = [];
  }

  private parseKnownLine(line: string): ParserEvent | null | undefined {
    if (/Please scan the QR code with WeChat/i.test(line)) {
      this.collectingQr = true;
      this.qrLines = [];
      return null;
    }
    if (/Starting WeChat QR login/i.test(line)) {
      return {
        type: "status",
        status: "starting",
        message: "正在请求微信登录二维码",
      };
    }
    if (/QR scanned, please confirm in WeChat/i.test(line)) {
      this.collectingQr = false;
      return {
        type: "status",
        status: "awaiting_qr",
        message: "二维码已扫描，请在微信确认",
      };
    }
    if (/Login successful/i.test(line)) {
      this.collectingQr = false;
      return {
        type: "status",
        status: "online",
        message: "微信登录成功",
      };
    }
    if (/Loaded saved token/i.test(line)) {
      return {
        type: "status",
        status: "online",
        message: "已使用本机保存的微信登录状态",
      };
    }
    if (/Starting message polling/i.test(line)) {
      return {
        type: "status",
        status: "online",
        message: "正在接收微信消息",
      };
    }
    if (
      /@zed-industries\/codex-acp/i.test(line) &&
      /replaced by @agentclientprotocol\/codex-acp/i.test(line)
    ) {
      return {
        type: "status",
        status: "error",
        message:
          "检测到旧版 Codex ACP，请完全退出旧版管理器并安装 0.1.4 或更高版本。",
      };
    }
    if (/requires a newer version of Codex/i.test(line)) {
      return {
        type: "status",
        status: "error",
        message:
          "当前 Codex ACP 不支持所选模型，请安装管理器 0.1.4 或更高版本后重试。",
      };
    }
    if (/\bFatal:/i.test(line)) {
      return {
        type: "status",
        status: "error",
        message: line.trim(),
      };
    }
    if (/Bridge stopped/i.test(line)) {
      return {
        type: "status",
        status: "stopped",
        message: "连接已停止",
      };
    }
    return undefined;
  }
}

export function stripAnsi(text: string): string {
  return text.replace(ANSI_SEQUENCE, "");
}
