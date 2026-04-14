import { NextResponse } from "next/server";
import { getSession } from "@/lib/sessions/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/sessions/[id]/files
 *   - no query: returns a recursive tree of files in the workspace
 *   - ?path=<rel> : returns { path, content } for a single file
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const session = getSession(id);
  if (!session || !session.sandbox) {
    return NextResponse.json({ error: "session not found" }, { status: 404 });
  }

  const url = new URL(req.url);
  const path = url.searchParams.get("path");

  try {
    if (path) {
      const content = await session.sandbox.readFile(path);
      return NextResponse.json({ path, content });
    }
    const entries = await session.sandbox.listFiles(".", true);
    return NextResponse.json({
      entries: entries
        .filter((e) => !e.path.startsWith("node_modules/") && !e.path.startsWith(".next/"))
        .slice(0, 500),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
