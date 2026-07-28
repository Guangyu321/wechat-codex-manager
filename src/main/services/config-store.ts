import {
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

import type { AppConfig } from "../../shared/contracts";
import { appConfigSchema, defaultAppConfig } from "../../shared/schemas";

const CONFIG_FILENAME = "config.json";

export class ConfigStore {
  readonly configPath: string;
  readonly temporaryPath: string;

  constructor(private readonly rootDirectory: string) {
    this.configPath = join(rootDirectory, CONFIG_FILENAME);
    this.temporaryPath = `${this.configPath}.tmp`;
  }

  defaults(): AppConfig {
    return defaultAppConfig();
  }

  async load(): Promise<AppConfig> {
    let source: string;

    try {
      source = await readFile(this.configPath, "utf8");
    } catch (error) {
      if (isMissingFile(error)) {
        return this.defaults();
      }
      throw error;
    }

    try {
      return appConfigSchema.parse(JSON.parse(source));
    } catch {
      await this.backUpInvalidConfig();
      return this.defaults();
    }
  }

  async save(config: AppConfig): Promise<AppConfig> {
    const validated = appConfigSchema.parse(config);
    const serialized = `${JSON.stringify(validated, null, 2)}\n`;

    await mkdir(this.rootDirectory, { recursive: true });
    await writeFile(this.temporaryPath, serialized, {
      encoding: "utf8",
      mode: 0o600,
    });

    try {
      await rename(this.temporaryPath, this.configPath);
    } catch (error) {
      await rm(this.temporaryPath, { force: true });
      throw error;
    }

    return validated;
  }

  async exportJson(): Promise<string> {
    const config = await this.load();
    return `${JSON.stringify(appConfigSchema.parse(config), null, 2)}\n`;
  }

  async importJson(source: string): Promise<AppConfig> {
    const validated = appConfigSchema.parse(JSON.parse(source));
    return this.save(validated);
  }

  private async backUpInvalidConfig(): Promise<void> {
    const timestamp = new Date().toISOString().replaceAll(":", "-");
    const destination = join(
      this.rootDirectory,
      `config.invalid-${timestamp}.json`,
    );
    await copyFile(this.configPath, destination);
  }
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
