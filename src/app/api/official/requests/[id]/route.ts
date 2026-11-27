import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { updateRequestStatus } from "@/lib/store";
import type { RequestStatus } from "@/lib/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user || user.role !== "official") {
    return NextResponse.json(
      { error: "Nagar Palika Official login required to approve or update municipal status." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  const reqId = Number(id);
  if (!Number.isInteger(reqId) || reqId <= 0) {
    return NextResponse.json({ error: "Invalid request ID." }, { status: 400 });
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const status = String(body.status || "").trim() as RequestStatus;
    const remark = String(body.admin_remark || "").trim();
    const updated = await updateRequestStatus(reqId, status, remark, user.full_name);
    if (!updated) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
