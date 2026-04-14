"use client";

import { useState } from "react";

export default function PreviewPane({
  url,
  isReady,
}: {
  url: string | null;
  isReady: boolean;
}) {
  const [nonce, setNonce] = useState(0);
  const srcUrl = url ? `${url}${url.includes("?") ? "&" : "?"}_v=${nonce}` : "";

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex items-center gap-2 border-b border-ink-800 bg-ink-950/70 px-3 py-2">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
        </div>
        <div className="flex-1 truncate rounded-md bg-ink-900/70 px-3 py-1 font-mono text-[11px] text-ink-400">
          {url || "preview booting…"}
        </div>
        <button
          type="button"
          onClick={() => setNonce((n) => n + 1)}
          disabled={!url}
          className="rounded-md border border-ink-700 px-2 py-1 text-[11px] text-ink-200 hover:bg-ink-800 disabled:opacity-30"
          title="Reload preview"
        >
          ↻
        </button>
        <a
          href={url || "#"}
          target="_blank"
          rel="noreferrer"
          className={`rounded-md border border-ink-700 px-2 py-1 text-[11px] text-ink-200 hover:bg-ink-800 ${
            url ? "" : "pointer-events-none opacity-30"
          }`}
          title="Open in new tab"
        >
          ↗
        </a>
      </div>
      <div className="relative flex-1 bg-ink-900">
        {url && isReady ? (
          <iframe
            key={srcUrl}
            src={srcUrl}
            className="h-full w-full border-0 bg-white"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-ink-700 border-t-indigo-400" />
              <p className="text-xs text-ink-400">
                {url ? "Waiting for dev server…" : "Booting sandbox…"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
