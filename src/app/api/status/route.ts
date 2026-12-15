import { NextResponse } from "next/server";
import { supabaseNoServidor } from "../gerar/acesso";

export const dynamic = "force-dynamic";

/**
 * `ia`: o servidor tem chave de IA. `exigeLogin`: há Supabase, então a IA só vale com login
 * (sem Supabase, quem roda o projeto com a própria chave usa a IA sem conta).
 */
export function GET() {
  const supabase = supabaseNoServidor();
  return NextResponse.json({
    ia: Boolean(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY),
    exigeLogin: supabase,
  });
}
