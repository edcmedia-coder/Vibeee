"use client";

import type { AgentEvent } from "@/lib/agent/events";
import { useState } from "react";

const TOOL_ICON: Record<string, string> = {
  write_file: "✎",
  read_file: "⤓",
  list_files: "≡",
  run_command: "»",
  install_package: "⤓",
  finish: "✓",
};

export default function AgentEventStream({ events }: { events: AgentEvent[] }) {
  if (events.length === 0) return null;

  return (
    <ul className="space-y-1 text-xs">
      {events.map((e, i) => (
        <EventRow key={i} event={e} />
      ))}
    </ul>
  );
}

function EventRow({ event }: { event: AgentEvent }) {
  const [open, setOpen] = useState(false);

  if (event.type === "tool_use") {
    const icon = TOOL_ICON[event.name] ?? "•";
    const label = describeToolInput(event.name, event.input);
    return (
      <li className="rounded border border-ink-700/60 bg-ink-800/40">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-2 px-2 py-1.5 text-left font-mono text-ink-200"
        >
          <span className="text-indigo-300">{icon}</span>
          <span className="text-indigo-300">{event.name}</span>
          <span className="truncate text-ink-300">{label}</span>
        </button>
        {open && (
          <pre className="max-h-64 overflow-auto border-t border-ink-700/60 p-2 text-[11px] leading-snug text-ink-300">
            {JSON.stringify(event.input, null, 2)}
          </pre>
        )}
      </li>
    );
  }

  if (event.type === "tool_result") {
    const color = event.ok ? "text-emerald-300" : "text-red-300";
    const preview = event.error || event.preview || "";
    return (
      <li className="flex items-start gap-2 rounded px-2 py-1 font-mono text-[11px]">
        <span className={color}>{event.ok ? "✓" : "✗"}</span>
        <span className="text-ink-400 truncate">{preview.split("\n")[0]}</span>
      </li>
    );
  }

  if (event.type === "file_written") {
    return (
      <li className="px-2 py-0.5 font-mono text-[11px] text-ink-400">
        wrote <span className="text-ink-200">{event.path}</span>
      </li>
    );
  }

  if (event.type === "error") {
    return (
      <li className="rounded border border-red-500/40 bg-red-950/30 px-2 py-1 text-[11px] text-red-200">
        error: {event.message}
      </li>
    );
  }

  if (event.type === "status" && event.status === "thinking") {
    return (
      <li className="px-2 py-0.5 text-[11px] italic text-ink-400">thinking…</li>
    );
  }

  return null;
}

function describeToolInput(name: string, input: unknown): string {
  if (!input || typeof input !== "object") return "";
  const i = input as Record<string, unknown>;
  if (name === "write_file") {
    const content = typeof i.content === "string" ? i.content : "";
    return `${i.path} (${content.length}b)`;
  }
  if (name === "read_file" || name === "list_files") return String(i.path ?? "");
  if (name === "run_command") return String(i.command ?? "");
  if (name === "install_package") return `${i.name}${i.dev ? " (dev)" : ""}`;
  if (name === "finish") return String(i.summary ?? "");
  return "";
}
