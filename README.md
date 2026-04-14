# Vibeee

Prompt-to-app. You type what you want, an AI coding agent builds the whole Next.js app inside an E2B sandbox, and a live preview streams back to your browser.

## What it does

1. Landing page with a single big prompt textarea.
2. On submit, Vibeee boots a fresh E2B sandbox, scaffolds a Next.js 15 + Tailwind project, and starts `npm run dev` inside it.
3. A split-pane build view opens: chat on the left, live preview iframe on the right.
4. An agent loop calls Claude with a tool-use system (`write_file`, `read_file`, `list_files`, `run_command`, `install_package`, `finish`) and executes each tool against the sandbox.
5. Every tool call streams back to the browser as Server-Sent Events, so you can watch the agent write files and run commands in real time.
6. You can ask for follow-up changes in the chat — the agent edits the same sandbox and the preview hot-reloads.
7. A `Download .zip` button exports the workspace (without `node_modules`) so you can run it locally.

## Stack

- **Next.js 15** App Router + TypeScript + Tailwind
- **Claude** via `@anthropic-ai/sdk` (default `claude-sonnet-4-6`, override via `ANTHROPIC_MODEL`)
- **E2B** for the sandbox (`e2b` npm package)
- In-memory session store (`globalThis` Map — single-instance only)

## Getting started

```bash
cp .env.example .env.local
# fill in ANTHROPIC_API_KEY and E2B_API_KEY

npm install
npm run dev
```

Open http://localhost:3000 and describe the app you want to build.

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Anthropic API key | — (required) |
| `ANTHROPIC_MODEL` | Model ID | `claude-sonnet-4-6` |
| `E2B_API_KEY` | E2B API key | — (required) |
| `VIBEEE_MAX_TOOL_ITERATIONS` | Max tool calls per user turn | `40` |
| `VIBEEE_MAX_SESSION_TOKENS` | Max total tokens per session | `2000000` |
| `VIBEEE_TOOL_TIMEOUT_MS` | Per-tool timeout | `60000` |
| `VIBEEE_COMMAND_TIMEOUT_MS` | `run_command` max timeout | `30000` |

## Guardrails

- 40-tool-call iteration cap per user turn
- Per-session token cap
- Per-tool 60s timeout
- `run_command` denylist (rm -rf /, fork bomb, mkfs, reboot, curl|sh, npm run dev, etc.)
- Path sanitization on `write_file`/`read_file` (no `..`, no absolute paths)
- Tool-result truncation to 16KB before appending to the message history
- Per-session mutex — a second POST to `/messages` during a running turn is rejected with 409

## Architecture

```
 ┌─────────────────┐
 │   app/page.tsx  │   Landing + prompt
 └────────┬────────┘
          │ POST /api/sessions
          ▼
 ┌─────────────────┐      ┌────────────────────────────┐
 │ VibeeeSandbox   │────▶│ E2B sandbox                 │
 │ (lib/sandbox)   │      │ next dev :3000 (public URL)│
 └────────┬────────┘      └────────────────────────────┘
          │                         ▲
          ▼                         │
 ┌─────────────────────────┐        │ tool calls
 │ runAgentTurn (loop.ts)  │────────┘
 │  ▸ Anthropic messages   │
 │  ▸ tool_use → execute   │
 │  ▸ SSE emit to UI       │
 └────────┬────────────────┘
          │ Server-Sent Events
          ▼
 ┌─────────────────────────┐
 │ app/build/[id]/page.tsx │  Chat + preview iframe + file tree
 └─────────────────────────┘
```

## Out of scope for v1

- Authentication / multi-user
- Persistent database
- Deploying the generated apps
- "Push to GitHub" (stretch)
- Non-Next.js stacks
