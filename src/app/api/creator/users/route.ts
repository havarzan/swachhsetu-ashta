import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { listUsers, registerUser } from "@/lib/store";
import type { UserRole } from "@/lib/types";

export async function GET(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user || user.role !== "creator") {
    return NextResponse.json({ error: "Team Creator access required." }, { status: 403 });
  }
  const users = await listUsers();
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user || user.role !== "creator") {
    return NextResponse.json(
      { error: "Only Team Creators can add team or official accounts." },
      { status: 403 }
    );
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const created = await registerUser({
      full_name: String(body.full_name || ""),
      identifier: String(body.identifier || ""),
      phone: String(body.phone || ""),
      password: String(body.password || ""),
      role: String(body.role || "creator") as UserRole,
    });
    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create account.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
