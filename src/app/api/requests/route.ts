import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { createRequest, listRequests } from "@/lib/store";

export async function GET(req: NextRequest) {
  const user = await getRequestUser(req);
  const includePhone = Boolean(user && (user.role === "official" || user.role === "creator"));
  const status = req.nextUrl.searchParams.get("status") || "";
  const search = req.nextUrl.searchParams.get("search") || "";
  const data = await listRequests({ status, search, includePhone });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in before submitting a request." },
      { status: 401 }
    );
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const created = await createRequest(body, user);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid request payload.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
