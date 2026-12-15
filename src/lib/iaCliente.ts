"use client";

import { LIMITE_TEXTO } from "./limiteIa";
import { getSupabase } from "./supabase";

/**
 * Chama /api/gerar com o token da sessão. O texto vai cortado no limite aceito pela rota.
 * Em erro, lança o status HTTP (401, 429…) para quem chamou cair no gerador local.
 */
export async function pedirIa<T = unknown>(corpo: { texto: string } & Record<string, unknown>) {
  const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  if (!token) throw 401;
  const r = await fetch("/api/gerar", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...corpo, texto: corpo.texto.slice(0, LIMITE_TEXTO) }),
  });
  if (!r.ok) throw r.status;
  return (await r.json()) as T;
}
