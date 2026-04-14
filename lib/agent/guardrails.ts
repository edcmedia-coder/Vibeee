export const MAX_TOOL_ITERATIONS = Number(process.env.VIBEEE_MAX_TOOL_ITERATIONS || 40);
export const MAX_SESSION_TOKENS = Number(process.env.VIBEEE_MAX_SESSION_TOKENS || 2_000_000);
export const TOOL_TIMEOUT_MS = Number(process.env.VIBEEE_TOOL_TIMEOUT_MS || 60_000);
export const COMMAND_TIMEOUT_MS = Number(process.env.VIBEEE_COMMAND_TIMEOUT_MS || 30_000);
export const MAX_TOOL_RESULT_CHARS = 16_000;

const COMMAND_DENYLIST: RegExp[] = [
  /\brm\s+-rf\s+\/($|[^.])/,
  /:\(\)\s*\{.*:\|:.*;.*\}\s*;\s*:/, // fork bomb
  /\bmkfs\b/,
  /\bdd\s+if=/,
  /\bshutdown\b/,
  /\breboot\b/,
  /\bhalt\b/,
  /\bcurl\b[^|]*\|\s*(ba)?sh/,
  /\bwget\b[^|]*\|\s*(ba)?sh/,
  /\bnpm\s+run\s+dev\b/, // dev server already running
  /\bnpm\s+start\b/,
  /\bnext\s+dev\b/,
  /\bnext\s+start\b/,
];

export function assertCommandAllowed(command: string): void {
  for (const re of COMMAND_DENYLIST) {
    if (re.test(command)) {
      throw new Error(`Command denied by guardrails: matched ${re.source}`);
    }
  }
}

export function assertPath(relPath: string): void {
  if (typeof relPath !== "string" || relPath.length === 0) {
    throw new Error("path must be a non-empty string");
  }
  if (relPath.includes("\0")) throw new Error("path must not contain null bytes");
  if (relPath.includes("..")) throw new Error("path traversal ('..') not allowed");
  if (relPath.startsWith("/") || /^[A-Za-z]:/.test(relPath)) {
    throw new Error("path must be relative to the workspace");
  }
}

export function truncateForContext(text: string): string {
  if (text.length <= MAX_TOOL_RESULT_CHARS) return text;
  const head = text.slice(0, MAX_TOOL_RESULT_CHARS - 200);
  const tail = text.slice(-150);
  return `${head}\n\n…[${text.length - MAX_TOOL_RESULT_CHARS} chars truncated]…\n${tail}`;
}

export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${ms}ms`)),
      ms,
    );
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}
