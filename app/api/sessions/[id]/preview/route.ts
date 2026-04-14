import { NextResponse } from "next/server";
import { getSession } from "@/lib/sessions/store";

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
    url: session.previewUrl,
    status: session.status,
    logs: session.logs.slice(-100),
  });
}
