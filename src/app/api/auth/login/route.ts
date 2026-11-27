import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/store";
import type { UserRole } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "").trim();
    const role = body.role ? (String(body.role).trim() as UserRole) : null;

    const auth = await authenticateUser(identifier, password, role);
    if (!auth) {
      return NextResponse.json(
        { error: "Invalid credentials or wrong login portal for this account." },
        { status: 401 }
      );
    }
    return NextResponse.json(auth);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Login failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
