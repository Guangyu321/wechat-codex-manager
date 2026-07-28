import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

export interface ResolvedCommand {
  command: string;
  args: string[];
}

export interface WindowsCliDependencies {
  where: (command: string) => Promise<string[]>;
  exists: (path: string) => Promise<boolean>;
}

const cliEntryByShim: Record<string, string[]> = {
  npm: ["node_modules", "npm", "bin", "npm-cli.js"],
  npx: ["node_modules", "npm", "bin", "npx-cli.js"],
  codex: ["node_modules", "@openai", "codex", "bin", "codex.js"],
};

export async function resolveWindowsNodeCli(
  command: string,
  args: string[],
  dependencies: WindowsCliDependencies = {
    where: whereExecutable,
    exists: pathExists,
  },
): Promise<ResolvedCommand> {
  const shimName = basename(command).replace(/\.cmd$/i, "").toLocaleLowerCase();
  const relativeEntry = cliEntryByShim[shimName];
  if (!relativeEntry) {
    throw new Error(`不支持的 Windows 命令包装器：${command}`);
  }

  const shimPaths = await dependencies.where(command);
  if (shimPaths.length === 0) {
    throw new Error(`找不到 ${command}，请确认已安装并加入 PATH。`);
  }

  let cliPath: string | undefined;
  let shimDirectory: string | undefined;
  for (const shimPath of shimPaths) {
    const directory = dirname(shimPath);
    const candidate = join(directory, ...relativeEntry);
    if (await dependencies.exists(candidate)) {
      cliPath = candidate;
      shimDirectory = directory;
      break;
    }
  }
  if (!cliPath || !shimDirectory) {
    throw new Error(`找不到 ${command} 对应的 JavaScript 入口文件。`);
  }

  const localNode = join(shimDirectory, "node.exe");
  const nodePath = (await dependencies.exists(localNode))
    ? localNode
    : (await dependencies.where("node.exe"))[0];
  if (!nodePath) {
    throw new Error("找不到 node.exe，请确认 Node.js 20+ 已加入 PATH。");
  }

  return {
    command: nodePath,
    args: [cliPath, ...args],
  };
}

async function whereExecutable(command: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const child = spawn("where.exe", [command], {
      windowsHide: true,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.once("error", reject);
    child.once("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            stderr.trim() || `where.exe 无法定位 ${command}（退出码 ${code}）`,
          ),
        );
        return;
      }
      resolve(
        stdout
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      );
    });
  });
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
