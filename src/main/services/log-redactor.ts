const REDACTED = "[REDACTED]";

export function redactLog(message: string): string {
  return message
    .replace(
      /((?:token|contextToken)\s*["']?\s*[:=]\s*["']?)([^"',\s}\]]+)/gi,
      `$1${REDACTED}`,
    )
    .replace(
      /(Authorization\s*:\s*Bearer\s+)([^\s"',}]+)/gi,
      `$1${REDACTED}`,
    )
    .replace(/\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}\b/g, REDACTED)
    .replace(
      /((?:api[_ -]?key)\s*["']?\s*[:=]?\s*["']?)(sk-[A-Za-z0-9_-]+)/gi,
      `$1${REDACTED}`,
    );
}
