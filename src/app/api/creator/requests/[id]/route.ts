import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { deleteRequest } from "@/lib/store";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user || user.role !== "creator") {
    return NextResponse.json({ error: "Team Creator moderation access required." }, { status: 403 });
  }
  const { id } = await context.params;
  const reqId = Number(id);
  if (!Number.isInteger(reqId) || reqId <= 0) {
    return NextResponse.json({ error: "Invalid request ID." }, { status: 400 });
  }
  const deleted = await deleteRequest(reqId);
  if (!deleted) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
