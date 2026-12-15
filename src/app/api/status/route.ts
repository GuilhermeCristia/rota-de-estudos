import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** A IA exige login, então só fica disponível com uma chave de IA e o Supabase configurado. */
export function GET() {
  return NextResponse.json({
    ia: Boolean(
      (process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY) &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
  });
}
