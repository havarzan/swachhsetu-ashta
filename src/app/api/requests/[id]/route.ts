import { NextRequest, NextResponse } from "next/server";
import { getRequestByCode } from "@/lib/store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const item = await getRequestByCode(decodeURIComponent(id));
  if (!item) {
    return NextResponse.json({ error: "Tracking code not found." }, { status: 404 });
  }
  return NextResponse.json(item);
}
