import type { AgentEvent } from "@/lib/agent/events";

/**
 * Creates a ReadableStream that encodes AgentEvents as SSE `data:` frames.
 * The returned `emit` function is safe to call many times from the agent
 * loop; `close` must be called when the loop finishes (or on error).
 */
export function createSSEStream(): {
  stream: ReadableStream<Uint8Array>;
  emit: (event: AgentEvent) => void;
  close: () => void;
} {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel() {
      closed = true;
    },
  });

  function emit(event: AgentEvent): void {
    if (closed) return;
    try {
      const payload = `data: ${JSON.stringify(event)}\n\n`;
      controller.enqueue(encoder.encode(payload));
    } catch {
      closed = true;
    }
  }

  function close(): void {
    if (closed) return;
    closed = true;
    try {
      controller.close();
    } catch {
      // already closed
    }
  }

  return { stream, emit, close };
}

export const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
} as const;
