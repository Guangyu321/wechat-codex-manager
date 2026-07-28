import {
  appendFile,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
} from "node:fs/promises";
import { join } from "node:path";

import type { LogEntry } from "../../shared/contracts";
import { redactLog } from "./log-redactor";

export class DeviceLogStore {
  constructor(private readonly rootDirectory: string) {}

  get rootPath(): string {
    return this.rootDirectory;
  }

  async append(entry: LogEntry): Promise<LogEntry> {
    const safeEntry = {
      ...entry,
      message: redactLog(entry.message),
    };
    await mkdir(this.rootDirectory, { recursive: true });
    await appendFile(
      this.logPath(entry.deviceId, entry.at),
      `${JSON.stringify(safeEntry)}\n`,
      "utf8",
    );
    return safeEntry;
  }

  async readRecent(deviceId: string, limit = 2_000): Promise<LogEntry[]> {
    const prefix = `${encodeDeviceId(deviceId)}-`;
    let filenames: string[];

    try {
      filenames = (await readdir(this.rootDirectory))
        .filter(
          (filename) => filename.startsWith(prefix) && filename.endsWith(".log"),
        )
        .sort();
    } catch (error) {
      if (isMissingFile(error)) return [];
      throw error;
    }

    const chunks = await Promise.all(
      filenames.map((filename) =>
        readFile(join(this.rootDirectory, filename), "utf8"),
      ),
    );
    const entries: LogEntry[] = [];

    for (const line of chunks.join("").split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line) as LogEntry;
        if (parsed.deviceId === deviceId) entries.push(parsed);
      } catch {
        // A truncated last line must not hide otherwise valid diagnostics.
      }
    }

    return entries.slice(-Math.max(0, Math.min(limit, 2_000)));
  }

  async prune(retentionDays: number): Promise<void> {
    let filenames: string[];
    try {
      filenames = await readdir(this.rootDirectory);
    } catch (error) {
      if (isMissingFile(error)) return;
      throw error;
    }

    const threshold = Date.now() - retentionDays * 86_400_000;
    await Promise.all(
      filenames
        .filter((filename) => filename.endsWith(".log"))
        .map(async (filename) => {
          const path = join(this.rootDirectory, filename);
          const metadata = await stat(path);
          if (metadata.mtimeMs < threshold) {
            await rm(path, { force: true });
          }
        }),
    );
  }

  private logPath(deviceId: string, at: string): string {
    const date = /^\d{4}-\d{2}-\d{2}/.exec(at)?.[0] ?? currentDate();
    return join(this.rootDirectory, `${encodeDeviceId(deviceId)}-${date}.log`);
  }
}

function encodeDeviceId(deviceId: string): string {
  return Buffer.from(deviceId, "utf8").toString("base64url");
}

function currentDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
