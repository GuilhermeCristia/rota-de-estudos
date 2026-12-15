"use client";

import { LIMITE_TEXTO } from "./limiteIa";
import { getSupabase } from "./supabase";

/**
 * Chama /api/gerar com o token da sessão (sem Supabase não há contas e o pedido vai sem token).
 * O texto vai cortado no limite aceito pela rota.
 * Em erro, lança o status HTTP (401, 429…) para quem chamou cair no gerador local.
 */
export async function pedirIa<T = unknown>(corpo: { texto: string } & Record<string, unknown>) {
  const sb = getSupabase();
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (sb) {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw 401;
    headers.authorization = `Bearer ${token}`;
  }
  const r = await fetch("/api/gerar", {
    method: "POST",
    headers,
    body: JSON.stringify({ ...corpo, texto: corpo.texto.slice(0, LIMITE_TEXTO) }),
  });
  if (!r.ok) throw r.status;
  return (await r.json()) as T;
}
