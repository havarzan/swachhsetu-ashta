import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { deleteUser } from "@/lib/store";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user || user.role !== "creator") {
    return NextResponse.json({ error: "Team Creator access required." }, { status: 403 });
  }
  const { id } = await context.params;
  const uid = Number(id);
  if (!Number.isInteger(uid) || uid <= 0) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }
  try {
    const deleted = await deleteUser(uid, user.id);
    if (!deleted) return NextResponse.json({ error: "User not found." }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Delete failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
