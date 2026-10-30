import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ ia: Boolean(process.env.ANTHROPIC_API_KEY) });
}
