import { NextRequest, NextResponse } from "next/server";
import { extractBearerToken } from "@/lib/auth";
import { logoutToken } from "@/lib/store";

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  await logoutToken(token);
  return NextResponse.json({ ok: true });
}
