import { NextResponse } from "next/server";
import {
  LIMITE_CORPO_BYTES,
  LimitadorJanela,
  inteiroDoAmbiente,
  ipDaRequisicao,
  tokenDoCabecalho,
  validarPedido,
} from "@/lib/limiteIa";
import { montarPrompt } from "@/lib/ia/prompts";
import { ErroProvedorIa, provedorDoAmbiente } from "@/lib/ia/provedores";
import { interpretarSaida } from "@/lib/ia/saida";
import { liberarIa, supabaseNoServidor } from "./acesso";

export const runtime = "nodejs";
export const maxDuration = 60;

// antes de tocar no Supabase ou na IA (e único limite quando não há Supabase): chamadas por IP a cada 10 minutos (por instância)
const limitePorIp = new LimitadorJanela(
  inteiroDoAmbiente(process.env.IA_LIMITE_POR_IP, 40),
  10 * 60_000,
);

export async function POST(req: Request) {
  const provedor = provedorDoAmbiente();
  if (!provedor) {
    return NextResponse.json(
      { erro: "IA não configurada (defina GEMINI_API_KEY ou ANTHROPIC_API_KEY)." },
      { status: 501 },
    );
  }

  const porIp = limitePorIp.tentar(ipDaRequisicao(req.headers), Date.now());
  if (!porIp.permitido) {
    return NextResponse.json(
      { erro: "Muitas requisições. Tente de novo daqui a pouco." },
      { status: 429, headers: { "retry-after": String(Math.ceil(porIp.tentarEmMs / 1000)) } },
    );
  }

  // com Supabase a IA exige login; sem ele (projeto rodando só com a chave de IA), não há contas
  const token = tokenDoCabecalho(req.headers.get("authorization"));
  if (!token && supabaseNoServidor()) {
    return NextResponse.json({ erro: "Entre na sua conta para usar a IA." }, { status: 401 });
  }

  if (Number(req.headers.get("content-length")) > LIMITE_CORPO_BYTES) {
    return NextResponse.json({ erro: "Requisição grande demais." }, { status: 413 });
  }
  let corpo: unknown;
  try {
    const bruto = await req.text();
    if (new TextEncoder().encode(bruto).length > LIMITE_CORPO_BYTES) {
      return NextResponse.json({ erro: "Requisição grande demais." }, { status: 413 });
    }
    corpo = JSON.parse(bruto);
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  const validacao = validarPedido(corpo);
  if (!validacao.ok) {
    return NextResponse.json({ erro: validacao.erro }, { status: validacao.status });
  }
  const pedido = validacao.pedido;

  // só conta o uso depois de validar o pedido (pedido inválido não gasta o limite)
  const acesso = await liberarIa(token, pedido.alvo);
  if (!acesso.ok) {
    return NextResponse.json(
      { erro: acesso.erro, limite: acesso.motivo },
      { status: acesso.status },
    );
  }

  const { sistema, usuario } = montarPrompt(pedido);

  let saida: string;
  try {
    saida = await provedor(sistema, usuario);
  } catch (e) {
    const status = e instanceof ErroProvedorIa && e.status === 429 ? 429 : 502;
    return NextResponse.json({ erro: e instanceof Error ? e.message : "Falha na IA." }, { status });
  }

  try {
    return NextResponse.json(interpretarSaida(saida, pedido));
  } catch {
    return NextResponse.json(
      { erro: "Não foi possível interpretar a resposta da IA." },
      { status: 502 },
    );
  }
}
