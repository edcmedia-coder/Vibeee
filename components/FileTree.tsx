"use client";

import { useEffect, useState } from "react";

type Entry = { name: string; path: string; type: "file" | "dir"; size?: number };

export default function FileTree({
  sessionId,
  refreshKey,
}: {
  sessionId: string;
  refreshKey: number;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [content, setContent] = useState<string>("");
  const [loadingContent, setLoadingContent] = useState(false);
  const [loadingList, setLoadingList] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingList(true);
    fetch(`/api/sessions/${sessionId}/files`)
      .then((r) => r.json())
      .then((data: { entries?: Entry[] }) => {
        if (!cancelled && data.entries) setEntries(data.entries);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoadingList(false));
    return () => {
      cancelled = true;
    };
  }, [sessionId, refreshKey]);

  useEffect(() => {
    if (!selected) {
      setContent("");
      return;
    }
    let cancelled = false;
    setLoadingContent(true);
    fetch(`/api/sessions/${sessionId}/files?path=${encodeURIComponent(selected)}`)
      .then((r) => r.json())
      .then((data: { content?: string; error?: string }) => {
        if (cancelled) return;
        setContent(data.content ?? data.error ?? "");
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoadingContent(false));
    return () => {
      cancelled = true;
    };
  }, [selected, sessionId, refreshKey]);

  const files = entries
    .filter((e) => e.type === "file")
    .sort((a, b) => a.path.localeCompare(b.path));

  return (
    <div className="flex h-full w-full">
      <div className="w-64 overflow-y-auto border-r border-ink-800 bg-ink-950/80 py-2 text-xs">
        {loadingList && <div className="px-3 py-2 text-ink-500">Loading…</div>}
        {!loadingList && files.length === 0 && (
          <div className="px-3 py-2 text-ink-500">No files yet.</div>
        )}
        {files.map((f) => (
          <button
            key={f.path}
            type="button"
            onClick={() => setSelected(f.path)}
            className={`block w-full truncate px-3 py-1 text-left font-mono ${
              selected === f.path
                ? "bg-indigo-500/20 text-white"
                : "text-ink-300 hover:bg-ink-800/60"
            }`}
            title={f.path}
          >
            {f.path}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-auto bg-ink-900/60">
        {selected ? (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-ink-800 px-3 py-1.5 font-mono text-[11px] text-ink-400">
              <span className="truncate">{selected}</span>
              {loadingContent && <span className="text-ink-500">loading…</span>}
            </div>
            <pre className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-snug text-ink-100">
              {content}
            </pre>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-ink-500">
            Select a file to view its contents.
          </div>
        )}
      </div>
    </div>
  );
}
