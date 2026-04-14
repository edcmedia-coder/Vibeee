"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const EXAMPLE_PROMPTS = [
  "A todo app with localStorage persistence and dark mode.",
  "A pomodoro timer with start/pause/reset and session history.",
  "A markdown editor with live preview, split view, and theme toggle.",
  "A tiny expense tracker with categories and a monthly summary chart.",
];

export default function PromptHero() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isPending) return;
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/sessions", { method: "POST" });
        const data = (await res.json()) as { sessionId?: string; error?: string };
        if (!res.ok || !data.sessionId) {
          throw new Error(data.error || "Failed to create session");
        }
        sessionStorage.setItem(`vibeee:initial:${data.sessionId}`, trimmed);
        router.push(`/build/${data.sessionId}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      }
    });
  }

  return (
    <div className="relative w-full max-w-3xl">
      <form onSubmit={onSubmit} className="w-full">
        <div className="rounded-2xl border border-ink-700 bg-ink-900/70 shadow-2xl backdrop-blur">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") onSubmit();
            }}
            placeholder="Describe the app you want to build — Vibeee will write the code and show a live preview."
            rows={5}
            className="w-full resize-none rounded-2xl bg-transparent p-5 text-base text-ink-100 placeholder:text-ink-400 focus:outline-none"
            autoFocus
          />
          <div className="flex items-center justify-between gap-3 border-t border-ink-700 p-3">
            <span className="pl-2 text-xs text-ink-400">
              ⌘/Ctrl+Enter to launch
            </span>
            <button
              type="submit"
              disabled={!prompt.trim() || isPending}
              className="rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 px-5 py-2 text-sm font-medium text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isPending ? "Booting sandbox…" : "Build it →"}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="mt-6">
        <p className="mb-2 text-xs uppercase tracking-wider text-ink-400">
          Try one of these
        </p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPrompt(p)}
              className="rounded-full border border-ink-700 bg-ink-900/50 px-3 py-1.5 text-xs text-ink-200 transition hover:border-ink-500 hover:bg-ink-800"
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
