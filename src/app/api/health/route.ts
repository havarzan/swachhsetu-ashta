import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getStorageMode } from "@/lib/store";

export async function GET() {
  await connection();
  return NextResponse.json({
    status: "ok",
    service: "SwachhSetu Ashta",
    storage: getStorageMode(),
  });
}
