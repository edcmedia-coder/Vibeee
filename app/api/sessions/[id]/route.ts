import { NextResponse } from "next/server";
import { deleteSession, getSession } from "@/lib/sessions/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const session = getSession(id);
  if (!session) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({
    id: session.id,
    status: session.status,
    previewUrl: session.previewUrl,
    tokensUsed: session.tokensUsed,
    createdAt: session.createdAt,
    chat: session.chat,
    errorMessage: session.errorMessage,
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const session = getSession(id);
  if (!session) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    if (session.sandbox) await session.sandbox.close();
  } catch {
    // ignore — we still want to evict the session from the store
  }
  session.status = "closed";
  deleteSession(id);
  return NextResponse.json({ ok: true });
}
