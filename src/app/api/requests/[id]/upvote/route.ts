import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { upvoteRequest } from "@/lib/store";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to support (+1) a dump-site request." },
      { status: 401 }
    );
  }
  const { id } = await context.params;
  const reqId = Number(id);
  if (!Number.isInteger(reqId) || reqId <= 0) {
    return NextResponse.json({ error: "Invalid request ID." }, { status: 400 });
  }
  try {
    const updated = await upvoteRequest(reqId, user.id);
    if (!updated) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not upvote.";
    return NextResponse.json({ error: msg }, { status: 409 });
  }
}
