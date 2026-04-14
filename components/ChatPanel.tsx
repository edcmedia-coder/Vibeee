"use client";

import { useEffect, useRef, useState } from "react";
import type { AgentEvent } from "@/lib/agent/events";
import AgentEventStream from "./AgentEventStream";

export type ChatMessage = {
  role: "user" | "assistant";
  text: string;
  events: AgentEvent[];
};

export default function ChatPanel({
  messages,
  isStreaming,
  onSend,
  tokensUsed,
}: {
  messages: ChatMessage[];
  isStreaming: boolean;
  onSend: (text: string) => void;
  tokensUsed: { input: number; output: number };
}) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isStreaming]);

  function onSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isStreaming) return;
    onSend(trimmed);
    setDraft("");
  }

  return (
    <div className="flex h-full flex-col border-r border-ink-700 bg-ink-950/60">
      <div className="flex items-center justify-between border-b border-ink-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <div
            className={`h-2 w-2 rounded-full ${
              isStreaming ? "animate-pulse bg-amber-400" : "bg-emerald-400"
            }`}
          />
          <span className="text-xs font-medium uppercase tracking-wide text-ink-300">
            {isStreaming ? "Agent running" : "Ready"}
          </span>
        </div>
        <span className="font-mono text-[10px] text-ink-500">
          {tokensUsed.input.toLocaleString()} in · {tokensUsed.output.toLocaleString()} out
        </span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 && (
          <div className="mt-20 text-center text-sm text-ink-500">
            Waiting for first prompt…
          </div>
        )}
        {messages.map((m, i) => (
          <MessageBubble key={i} message={m} />
        ))}
      </div>

      <form
        onSubmit={onSubmit}
        className="border-t border-ink-800 bg-ink-950/80 p-3"
      >
        <div className="rounded-xl border border-ink-700 bg-ink-900/60 focus-within:border-indigo-500/60">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") onSubmit();
            }}
            disabled={isStreaming}
            placeholder={
              isStreaming
                ? "Agent is working… follow-ups will be enabled when it finishes."
                : "Ask for a change — e.g. 'add a dark mode toggle to the header'"
            }
            rows={3}
            className="w-full resize-none rounded-xl bg-transparent p-3 text-sm text-ink-100 placeholder:text-ink-500 focus:outline-none disabled:opacity-50"
          />
          <div className="flex items-center justify-between border-t border-ink-800 px-3 py-1.5 text-[10px] text-ink-500">
            <span>⌘/Ctrl+Enter to send</span>
            <button
              type="submit"
              disabled={isStreaming || !draft.trim()}
              className="rounded-md bg-indigo-500 px-3 py-1 text-xs font-medium text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div
      className={`flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}
    >
      <div
        className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm leading-relaxed ${
          isUser
            ? "bg-indigo-600/80 text-white"
            : "bg-ink-800/80 text-ink-100"
        }`}
      >
        {message.text || (isUser ? "" : "…")}
      </div>
      {!isUser && message.events.length > 0 && (
        <div className="w-full max-w-[92%]">
          <AgentEventStream events={message.events} />
        </div>
      )}
    </div>
  );
}
