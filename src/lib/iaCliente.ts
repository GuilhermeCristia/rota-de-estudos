"use client";

import { ErroPedidoIa, type RespostaDe } from "./ia/resposta";
import { LIMITE_TEXTO, type AlvoIa } from "./limiteIa";
import { getSupabase } from "./supabase";

/**
 * Chama /api/gerar com o token da sessão (sem Supabase não há contas e o pedido vai sem token).
 * O texto vai cortado no limite aceito pela rota.
 * Em erro, lança um ErroPedidoIa com o status HTTP (401, 429…) para quem chamou cair no gerador local.
 */
export async function pedirIa<A extends AlvoIa>(
  corpo: { alvo: A; texto: string } & Record<string, unknown>,
): Promise<RespostaDe<A>> {
  const sb = getSupabase();
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (sb) {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new ErroPedidoIa(401);
    headers.authorization = `Bearer ${token}`;
  }
  const r = await fetch("/api/gerar", {
    method: "POST",
    headers,
    body: JSON.stringify({ ...corpo, texto: corpo.texto.slice(0, LIMITE_TEXTO) }),
  });
  if (!r.ok) throw new ErroPedidoIa(r.status);
  // a rota normaliza a saída da IA antes de responder (ver normalizarQuestoes e companhia)
  return (await r.json()) as RespostaDe<A>;
}
