import archiver from "archiver";
import { PassThrough } from "node:stream";
import type { VibeeeSandbox } from "@/lib/sandbox/e2b";

const IGNORE = /^(node_modules|\.next|\.git|dist|\.turbo)(\/|$)/;

/**
 * Stream a zip archive of the sandbox workspace (minus heavy dirs) to the
 * browser. Recursively walks the workspace via the sandbox and pipes each
 * file into an archiver stream.
 */
export async function zipSandboxWorkspace(
  sandbox: VibeeeSandbox,
): Promise<ReadableStream<Uint8Array>> {
  const archive = archiver("zip", { zlib: { level: 9 } });
  const passthrough = new PassThrough();
  archive.pipe(passthrough);

  const entries = await sandbox.listFiles(".", true);
  const files = entries.filter(
    (e) => e.type === "file" && !IGNORE.test(e.path),
  );

  for (const file of files) {
    try {
      const content = await sandbox.readFile(file.path);
      archive.append(content, { name: file.path });
    } catch {
      // skip unreadable file
    }
  }
  archive.finalize().catch(() => undefined);

  // Convert Node.js stream → Web ReadableStream.
  return new ReadableStream<Uint8Array>({
    start(controller) {
      passthrough.on("data", (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
      passthrough.on("end", () => controller.close());
      passthrough.on("error", (err) => controller.error(err));
    },
    cancel() {
      passthrough.destroy();
    },
  });
}
