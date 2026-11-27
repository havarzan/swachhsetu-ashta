import { NextRequest, NextResponse } from "next/server";
import { authenticateUser, registerUser } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const created = await registerUser({
      full_name: String(body.full_name || ""),
      identifier: String(body.identifier || ""),
      phone: String(body.phone || ""),
      password: String(body.password || ""),
      role: "citizen",
    });
    const auth = await authenticateUser(created.identifier, String(body.password || ""));
    return NextResponse.json(auth, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Registration failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
