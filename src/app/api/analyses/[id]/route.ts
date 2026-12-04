import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteUserAnalysis, toggleStarAnalysis } from "@/lib/db/analysis-repo";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    const isStarred = await toggleStarAnalysis(user.id, id);
    return NextResponse.json({ ok: true, isStarred });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update analysis." },
      { status: 404 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { id } = await context.params;
  await deleteUserAnalysis(user.id, id);
  return NextResponse.json({ ok: true });
}
