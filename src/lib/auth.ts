import type { NextRequest } from "next/server";
import { getUserByToken } from "./store";
import type { PublicUser } from "./types";

export function extractBearerToken(req: NextRequest): string {
  const auth = req.headers.get("authorization") || "";
  return auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
}

export async function getRequestUser(req: NextRequest): Promise<PublicUser | null> {
  const token = extractBearerToken(req);
  return getUserByToken(token);
}
