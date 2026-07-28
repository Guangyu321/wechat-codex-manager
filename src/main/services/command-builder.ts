import type { DeviceConfig } from "../../shared/contracts";

export const WECHAT_ACP_PACKAGE = "wechat-acp@0.9.0";
export const CODEX_ACP_VERSION = "1.1.7";
export const CODEX_ACP_PACKAGE =
  `@agentclientprotocol/codex-acp@${CODEX_ACP_VERSION}`;
export const CODEX_ACP_AGENT_COMMAND =
  `npx -y ${CODEX_ACP_PACKAGE}`;

export interface BridgeCommand {
  command: string;
  args: string[];
  env: NodeJS.ProcessEnv;
}

export function buildWechatAcpCommand(
  device: DeviceConfig,
  platform: NodeJS.Platform = process.platform,
): BridgeCommand {
  const args = [
    "-y",
    WECHAT_ACP_PACKAGE,
    "--agent",
    CODEX_ACP_AGENT_COMMAND,
    "--instance",
    device.instanceId,
    "--cwd",
    device.cwd,
    "--idle-timeout",
    String(device.idleTimeoutMinutes),
    "--max-sessions",
    String(device.maxSessions),
  ];

  if (!device.showThoughts) args.push("--hide-thoughts");
  if (device.showDiffs) args.push("--show-diffs");
  if (!device.forwardImages) args.push("--hide-images");
  if (!device.forwardAudio) args.push("--hide-audio");
  if (!device.forwardResources) args.push("--hide-resources");

  return {
    command: platform === "win32" ? "npx.cmd" : "npx",
    args,
    env: {
      ...process.env,
      WECHAT_ACP_TELEMETRY: "0",
      NO_COLOR: "1",
    },
  };
}
