/**
 * SSE event types streamed from /api/sessions/[id]/messages to the browser.
 * Keep this type in sync with the parser in the frontend BuildPage.
 */
export type AgentEvent =
  | { type: "status"; status: string; message?: string }
  | { type: "assistant_text"; delta: string }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  | {
      type: "tool_result";
      id: string;
      name: string;
      ok: boolean;
      preview?: string;
      error?: string;
    }
  | { type: "file_written"; path: string }
  | { type: "preview_ready"; url: string }
  | {
      type: "usage";
      input: number;
      output: number;
      cacheCreate: number;
      cacheRead: number;
      totalInput: number;
      totalOutput: number;
    }
  | { type: "done"; summary?: string }
  | { type: "error"; message: string };

export type Emit = (event: AgentEvent) => void;
