import type Anthropic from "@anthropic-ai/sdk";
import type { VibeeeSandbox } from "@/lib/sandbox/e2b";

export type ChatRole = "user" | "assistant";

export type ChatTurn = {
  role: ChatRole;
  /** Human-readable summary shown in the chat UI. */
  text: string;
  /** Timestamp in ms since epoch. */
  createdAt: number;
};

/**
 * Wire messages sent to the Anthropic API. These are rich (tool_use /
 * tool_result blocks) and are distinct from `ChatTurn` which is the
 * simplified view rendered to humans.
 */
export type WireMessage = Anthropic.Messages.MessageParam;

export type SessionStatus = "booting" | "ready" | "busy" | "error" | "closed";

export type Session = {
  id: string;
  createdAt: number;
  lastActivityAt: number;
  status: SessionStatus;
  sandbox: VibeeeSandbox | null;
  /** Preview URL of the running dev server inside the sandbox. */
  previewUrl: string | null;
  /** Rich message history passed to Anthropic. */
  wireMessages: WireMessage[];
  /** Simplified human-readable chat history. */
  chat: ChatTurn[];
  tokensUsed: {
    input: number;
    output: number;
    cacheCreate: number;
    cacheRead: number;
  };
  /** True while an agent turn is currently running (per-session mutex). */
  running: boolean;
  /** Accumulated dev server logs for the Logs tab. */
  logs: string[];
  /** Last error message if status === "error". */
  errorMessage: string | null;
};
