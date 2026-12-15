import { createClient } from "@supabase/supabase-js";
import { inteiroDoAmbiente, type AlvoIa } from "@/lib/limiteIa";

/** Chamadas à IA por usuário a cada hora (cada parte pedida em /gerar é uma chamada). */
export const LIMITE_POR_USUARIO = inteiroDoAmbiente(process.env.IA_LIMITE_POR_HORA, 30);
/** Chamadas à IA somando todos os usuários a cada hora (contra quem cria várias contas). */
export const LIMITE_GLOBAL = inteiroDoAmbiente(process.env.IA_LIMITE_GLOBAL_POR_HORA, 300);

export type Acesso =
  | { ok: true }
  | { ok: false; status: 401 | 429 | 503; erro: string; motivo?: "usuario" | "global" };

/** Se o servidor tem Supabase: com ele, a IA exige login e o limite fica no banco (`uso_ia`). */
export function supabaseNoServidor(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Com Supabase: valida o token e registra o uso na tabela `uso_ia` (função `registrar_uso_ia`,
 * com RLS). Usa só a chave pública: as consultas rodam como o próprio usuário.
 * Sem Supabase (quem roda o projeto só com a própria chave de IA): libera sem login; o único
 * limite é o por IP, aplicado antes na rota.
 */
export async function liberarIa(token: string | null, alvo: AlvoIa): Promise<Acesso> {
  if (!supabaseNoServidor()) return { ok: true };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  if (!token) return { ok: false, status: 401, erro: "Entre na sua conta para usar a IA." };

  const sb = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: usuario, error: erroUsuario } = await sb.auth.getUser(token);
  if (erroUsuario || !usuario.user)
    return { ok: false, status: 401, erro: "Sessão expirada. Entre de novo para usar a IA." };

  const { data, error } = await sb.rpc("registrar_uso_ia", {
    p_alvo: alvo,
    p_limite_usuario: LIMITE_POR_USUARIO,
    p_limite_global: LIMITE_GLOBAL,
  });
  if (error) {
    // sem a tabela/função (schema.sql não aplicado) a IA fica bloqueada: melhor que sem limite
    console.error("Falha ao registrar o uso da IA:", error.message);
    return { ok: false, status: 503, erro: "A IA está indisponível agora." };
  }
  if (data === "limite_usuario")
    return {
      ok: false,
      status: 429,
      motivo: "usuario",
      erro: `Você atingiu o limite de ${LIMITE_POR_USUARIO} usos da IA por hora.`,
    };
  if (data === "limite_global")
    return {
      ok: false,
      status: 429,
      motivo: "global",
      erro: "Muita gente usando a IA agora. Tente de novo mais tarde.",
    };
  return { ok: true };
}
