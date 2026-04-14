import { Sandbox, type CommandHandle, type EntryInfo, FileType } from "e2b";

export const WORKSPACE = "/home/user/workspace";

const IGNORED_DIRS = new Set(["node_modules", ".next", ".git", "dist", ".turbo"]);

export type FileEntry = {
  name: string;
  path: string; // relative to WORKSPACE
  type: "file" | "dir";
  size?: number;
};

export type RunResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

/**
 * VibeeeSandbox wraps an E2B `Sandbox` with Next.js-project-shaped helpers:
 * scaffold a fresh Next.js + Tailwind app, start `npm run dev`, expose a
 * public preview URL, and provide the tool-level primitives the agent
 * loop invokes.
 */
export class VibeeeSandbox {
  readonly sbx: Sandbox;
  previewUrl: string | null = null;
  devHandle: CommandHandle | null = null;
  readonly logs: string[] = [];

  private constructor(sbx: Sandbox) {
    this.sbx = sbx;
  }

  static async create(opts?: { timeoutMs?: number }): Promise<VibeeeSandbox> {
    if (!process.env.E2B_API_KEY) {
      throw new Error("E2B_API_KEY is not set");
    }
    const sbx = await Sandbox.create({
      apiKey: process.env.E2B_API_KEY,
      timeoutMs: opts?.timeoutMs ?? 15 * 60 * 1000,
    });
    const wrapper = new VibeeeSandbox(sbx);
    await wrapper.scaffoldTemplate();
    await wrapper.startDevServer();
    return wrapper;
  }

  /** Scaffold a Next.js 15 + Tailwind + TS project into WORKSPACE. */
  async scaffoldTemplate(): Promise<void> {
    await this.sbx.commands.run(`mkdir -p ${WORKSPACE}`, { timeoutMs: 10_000 });

    // Check if the workspace already has a package.json (retry-safe).
    const has = await this.sbx.files.exists(`${WORKSPACE}/package.json`).catch(() => false);
    if (has) return;

    const result = await this.sbx.commands.run(
      `cd ${WORKSPACE} && npx --yes create-next-app@latest . ` +
        `--ts --tailwind --app --eslint --no-src-dir ` +
        `--import-alias "@/*" --use-npm --no-git --yes`,
      { timeoutMs: 5 * 60 * 1000 },
    );
    if (result.exitCode !== 0) {
      throw new Error(
        `create-next-app failed (exit ${result.exitCode}): ${result.stderr.slice(0, 500)}`,
      );
    }
  }

  /** Start `npm run dev` as a background process and resolve the preview URL. */
  async startDevServer(port = 3000): Promise<void> {
    // Kill any leftover dev server first.
    await this.sbx.commands
      .run(`pkill -f "next dev" || true`, { timeoutMs: 5_000 })
      .catch(() => undefined);

    const host = this.sbx.getHost(port);
    this.previewUrl = host.startsWith("http") ? host : `https://${host}`;

    const appendLog = (data: string) => {
      this.logs.push(data);
      if (this.logs.length > 500) this.logs.shift();
    };

    this.devHandle = await this.sbx.commands.run(
      `cd ${WORKSPACE} && npm run dev -- -p ${port} -H 0.0.0.0`,
      {
        background: true,
        timeoutMs: 0,
        onStdout: appendLog,
        onStderr: appendLog,
      },
    );

    await this.waitForDevReady(this.previewUrl, 90_000);
  }

  /** Poll the preview URL until it returns any response (200/3xx/4xx). */
  private async waitForDevReady(url: string, timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(url, { method: "GET" });
        // Any HTTP response from Next dev (even 404) means the server is up.
        if (res.status < 500) return;
      } catch {
        // connection refused while booting — retry
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    throw new Error("Dev server did not become ready within timeout");
  }

  keepalive(): Promise<void> {
    return this.sbx.setTimeout(15 * 60 * 1000);
  }

  // ---------- File / command primitives ----------

  async writeFile(relPath: string, content: string): Promise<void> {
    const abs = this.resolve(relPath);
    await this.sbx.files.write(abs, content);
  }

  async readFile(relPath: string): Promise<string> {
    const abs = this.resolve(relPath);
    return this.sbx.files.read(abs);
  }

  async listFiles(relDir = ".", recursive = false): Promise<FileEntry[]> {
    const abs = this.resolve(relDir);
    const entries = await this.sbx.files.list(abs, { depth: recursive ? 5 : 1 });
    return entries
      .filter((e) => !IGNORED_DIRS.has(e.name))
      .map((e) => this.toFileEntry(e));
  }

  async runCommand(command: string, timeoutMs = 30_000): Promise<RunResult> {
    const result = await this.sbx.commands.run(command, {
      cwd: WORKSPACE,
      timeoutMs,
    });
    return {
      exitCode: result.exitCode,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  }

  async installPackage(name: string, dev = false): Promise<RunResult> {
    // Basic whitelist on package names: only valid npm name chars.
    if (!/^(@[a-z0-9-_]+\/)?[a-z0-9][a-z0-9-_.]*(@[\w.\-^~><=*|| ]+)?$/i.test(name)) {
      throw new Error(`Invalid package name: ${name}`);
    }
    return this.runCommand(`npm install ${dev ? "-D " : ""}${name}`, 5 * 60 * 1000);
  }

  async restartDevServer(): Promise<void> {
    await this.sbx.commands
      .run(`pkill -f "next dev" || true`, { timeoutMs: 5_000 })
      .catch(() => undefined);
    this.devHandle = null;
    await this.startDevServer();
  }

  async close(): Promise<void> {
    try {
      if (this.devHandle) {
        await this.devHandle.kill().catch(() => undefined);
      }
    } finally {
      await this.sbx.kill().catch(() => undefined);
    }
  }

  // ---------- Helpers ----------

  /** Resolve a relative path to an absolute sandbox path, rejecting traversal. */
  private resolve(relPath: string): string {
    const normalized = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (normalized.includes("..")) {
      throw new Error(`Path traversal not allowed: ${relPath}`);
    }
    return normalized ? `${WORKSPACE}/${normalized}` : WORKSPACE;
  }

  private toFileEntry(e: EntryInfo): FileEntry {
    return {
      name: e.name,
      path: e.path.replace(`${WORKSPACE}/`, "").replace(WORKSPACE, "") || e.name,
      type: e.type === FileType.DIR ? "dir" : "file",
      size: e.size,
    };
  }
}
