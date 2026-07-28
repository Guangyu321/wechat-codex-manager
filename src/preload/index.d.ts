import type { WechatCodexApi } from "../shared/ipc";

declare global {
  interface Window {
    wechatCodex: WechatCodexApi;
  }
}

export {};
