import { getSession, touchSession } from "@/lib/sessions/store";
import { createSSEStream, SSE_HEADERS } from "@/lib/utils/sse";
import { runAgentTurn } from "@/lib/agent/loop";

export const runtime = "nodejs";
export const maxDuration = 600;
export const dynamic = "force-dynamic";

/**
 * POST /api/sessions/[id]/messages
 * Body: { content: string }
 *
 * Streams agent events as Server-Sent Events until the agent turn completes
 * (success, error, or cap hit).
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const session = getSession(id);
  if (!session) {
    return new Response(JSON.stringify({ error: "session not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!session.sandbox) {
    return new Response(JSON.stringify({ error: "session has no sandbox" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (session.running) {
    return new Response(JSON.stringify({ error: "another turn is in progress" }), {
      status: 409,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: { content?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid json body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const content = (body.content ?? "").toString().trim();
  if (!content) {
    return new Response(JSON.stringify({ error: "content is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { stream, emit, close } = createSSEStream();

  session.running = true;
  session.status = "busy";
  touchSession(session);

  // Fire-and-forget the agent loop. It emits into the SSE stream.
  (async () => {
    try {
      if (session.previewUrl) {
        emit({ type: "preview_ready", url: session.previewUrl });
      }
      await session.sandbox?.keepalive().catch(() => undefined);
      await runAgentTurn(session, content, emit);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      emit({ type: "error", message });
    } finally {
      session.running = false;
      session.status = "ready";
      touchSession(session);
      close();
    }
  })();

  return new Response(stream, { headers: SSE_HEADERS });
}
