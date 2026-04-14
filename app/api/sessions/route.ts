import { NextResponse } from "next/server";
import { createEmptySession } from "@/lib/sessions/store";
import { VibeeeSandbox } from "@/lib/sandbox/e2b";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * POST /api/sessions
 *
 * Creates a new session, boots an E2B sandbox, scaffolds a base Next.js +
 * Tailwind project, and starts a dev server. Returns the session id and
 * the preview URL once the dev server is reachable.
 */
export async function POST(): Promise<Response> {
  const session = createEmptySession();
  try {
    const sandbox = await VibeeeSandbox.create();
    session.sandbox = sandbox;
    session.previewUrl = sandbox.previewUrl;
    session.status = "ready";
    session.logs = sandbox.logs;
    return NextResponse.json({
      sessionId: session.id,
      previewUrl: session.previewUrl,
    });
  } catch (err) {
    session.status = "error";
    session.errorMessage = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { sessionId: session.id, error: session.errorMessage },
      { status: 500 },
    );
  }
}
