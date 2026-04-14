import type Anthropic from "@anthropic-ai/sdk";
import { getAnthropic, getAgentModel } from "./anthropic";
import { AGENT_TOOLS, type ToolName } from "./tools";
import { buildSystemPrompt } from "./systemPrompt";
import {
  MAX_TOOL_ITERATIONS,
  MAX_SESSION_TOKENS,
  TOOL_TIMEOUT_MS,
  COMMAND_TIMEOUT_MS,
  assertCommandAllowed,
  assertPath,
  truncateForContext,
  withTimeout,
} from "./guardrails";
import type { Emit } from "./events";
import type { Session } from "@/lib/sessions/types";
import type { VibeeeSandbox } from "@/lib/sandbox/e2b";

/**
 * Run one agent turn: push the new user message, then loop
 * call Claude → execute tool_use blocks → append tool_result → repeat,
 * until `finish`, `end_turn`, iteration cap, or error.
 */
export async function runAgentTurn(
  session: Session,
  userMessage: string,
  emit: Emit,
): Promise<void> {
  if (!session.sandbox) throw new Error("Session has no sandbox");
  const sandbox = session.sandbox;
  const anthropic = getAnthropic();
  const model = getAgentModel();

  session.wireMessages.push({
    role: "user",
    content: [{ type: "text", text: userMessage }],
  });
  session.chat.push({ role: "user", text: userMessage, createdAt: Date.now() });

  const projectMap = await buildProjectMap(sandbox).catch(() => "");
  const systemBlocks = buildSystemPrompt(projectMap);

  for (let iter = 0; iter < MAX_TOOL_ITERATIONS; iter++) {
    if (totalTokens(session) > MAX_SESSION_TOKENS) {
      emit({ type: "error", message: "Session token cap exceeded" });
      return;
    }

    emit({ type: "status", status: "thinking" });

    const response = await anthropic.messages.create({
      model,
      max_tokens: 8192,
      system: systemBlocks,
      tools: AGENT_TOOLS,
      messages: session.wireMessages,
      stream: false,
    });

    // Accumulate usage.
    const u = response.usage;
    session.tokensUsed.input += u.input_tokens;
    session.tokensUsed.output += u.output_tokens;
    session.tokensUsed.cacheCreate += u.cache_creation_input_tokens ?? 0;
    session.tokensUsed.cacheRead += u.cache_read_input_tokens ?? 0;
    emit({
      type: "usage",
      input: u.input_tokens,
      output: u.output_tokens,
      cacheCreate: u.cache_creation_input_tokens ?? 0,
      cacheRead: u.cache_read_input_tokens ?? 0,
      totalInput: session.tokensUsed.input + session.tokensUsed.cacheCreate + session.tokensUsed.cacheRead,
      totalOutput: session.tokensUsed.output,
    });

    // Emit any assistant text blocks as deltas so the UI can render them.
    const assistantText: string[] = [];
    for (const block of response.content) {
      if (block.type === "text") {
        assistantText.push(block.text);
        if (block.text) emit({ type: "assistant_text", delta: block.text });
      }
    }

    // Append the assistant message verbatim to wireMessages.
    session.wireMessages.push({
      role: "assistant",
      content: response.content,
    });

    if (response.stop_reason !== "tool_use") {
      // end_turn, max_tokens, stop_sequence — the turn is over.
      session.chat.push({
        role: "assistant",
        text: assistantText.join("\n").trim() || "(no response)",
        createdAt: Date.now(),
      });
      emit({ type: "done", summary: assistantText.join("\n").slice(0, 500) });
      return;
    }

    // Execute each tool_use block in order.
    const toolResults: Anthropic.Messages.ToolResultBlockParam[] = [];
    let finished = false;
    let finishSummary = "";

    for (const block of response.content) {
      if (block.type !== "tool_use") continue;

      const name = block.name as ToolName;
      const input = (block.input ?? {}) as Record<string, unknown>;
      emit({ type: "tool_use", id: block.id, name, input });

      if (name === "finish") {
        finished = true;
        finishSummary = String(input.summary ?? "");
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: "ok",
        });
        emit({ type: "tool_result", id: block.id, name, ok: true, preview: "ok" });
        continue;
      }

      try {
        const resultText = await withTimeout(
          executeTool(name, input, sandbox, emit),
          TOOL_TIMEOUT_MS,
          `tool ${name}`,
        );
        const truncated = truncateForContext(resultText);
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: truncated,
        });
        emit({
          type: "tool_result",
          id: block.id,
          name,
          ok: true,
          preview: truncated.slice(0, 500),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: `ERROR: ${msg}`,
          is_error: true,
        });
        emit({ type: "tool_result", id: block.id, name, ok: false, error: msg });
      }
    }

    session.wireMessages.push({ role: "user", content: toolResults });

    if (finished) {
      session.chat.push({
        role: "assistant",
        text: finishSummary || assistantText.join("\n").trim() || "Done.",
        createdAt: Date.now(),
      });
      // Nudge the preview URL once more so the UI can mark it ready.
      if (session.previewUrl) {
        emit({ type: "preview_ready", url: session.previewUrl });
      }
      emit({ type: "done", summary: finishSummary });
      return;
    }
  }

  emit({
    type: "error",
    message: `Max iterations (${MAX_TOOL_ITERATIONS}) reached without a finish`,
  });
  session.chat.push({
    role: "assistant",
    text: "(Max iterations reached without completion.)",
    createdAt: Date.now(),
  });
}

async function executeTool(
  name: ToolName,
  input: Record<string, unknown>,
  sandbox: VibeeeSandbox,
  emit: Emit,
): Promise<string> {
  switch (name) {
    case "write_file": {
      const path = String(input.path || "");
      const content = String(input.content ?? "");
      assertPath(path);
      await sandbox.writeFile(path, content);
      emit({ type: "file_written", path });
      return `Wrote ${content.length} bytes to ${path}`;
    }
    case "read_file": {
      const path = String(input.path || "");
      assertPath(path);
      const content = await sandbox.readFile(path);
      return content;
    }
    case "list_files": {
      const path = String(input.path || ".");
      if (path !== ".") assertPath(path);
      const recursive = Boolean(input.recursive);
      const entries = await sandbox.listFiles(path, recursive);
      return entries
        .map((e) => `${e.type === "dir" ? "d" : "f"} ${e.path}${e.size ? ` (${e.size}b)` : ""}`)
        .join("\n") || "(empty)";
    }
    case "run_command": {
      const command = String(input.command || "");
      const timeoutSec = Math.max(1, Math.min(30, Number(input.timeoutSec ?? 20)));
      assertCommandAllowed(command);
      const result = await sandbox.runCommand(
        command,
        Math.min(timeoutSec * 1000, COMMAND_TIMEOUT_MS),
      );
      return (
        `exit ${result.exitCode}\n` +
        (result.stdout ? `--- stdout ---\n${result.stdout}\n` : "") +
        (result.stderr ? `--- stderr ---\n${result.stderr}\n` : "")
      ).trim();
    }
    case "install_package": {
      const pkg = String(input.name || "");
      const dev = Boolean(input.dev);
      const result = await sandbox.installPackage(pkg, dev);
      return (
        `exit ${result.exitCode}\n` +
        (result.stdout ? `--- stdout ---\n${result.stdout.slice(-800)}\n` : "") +
        (result.stderr ? `--- stderr ---\n${result.stderr.slice(-800)}\n` : "")
      ).trim();
    }
    case "finish":
      // Handled in the caller.
      return "ok";
  }
}

async function buildProjectMap(sandbox: VibeeeSandbox): Promise<string> {
  try {
    const entries = await sandbox.listFiles(".", true);
    const interesting = entries
      .filter((e) => e.type === "file")
      .filter((e) => !/\.(lock|map)$/.test(e.name))
      .filter((e) => !e.path.startsWith("node_modules/") && !e.path.startsWith(".next/"))
      .slice(0, 200);
    return interesting.map((e) => `- ${e.path}`).join("\n");
  } catch {
    return "";
  }
}

function totalTokens(session: Session): number {
  const t = session.tokensUsed;
  return t.input + t.output + t.cacheCreate + t.cacheRead;
}
