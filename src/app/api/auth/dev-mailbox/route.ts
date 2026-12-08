import { NextRequest, NextResponse } from "next/server";
import { getDevMailbox } from "@/lib/services/email";

export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production." }, { status: 404 });
  }
  const email = req.nextUrl.searchParams.get("email") || undefined;
  return NextResponse.json({ messages: getDevMailbox(email) });
}
