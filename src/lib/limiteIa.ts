import type { Modo, TamanhoResumo } from "./tipos";

/*
 * Regras de proteção da rota /api/gerar (sem dependências do servidor, para testar):
 * validação do corpo, limite em memória por IP e leitura do token de acesso.
 */

/** ~40 mil tokens: cobre apostilas inteiras. O cliente corta o texto neste tamanho antes de enviar. */
export const LIMITE_TEXTO = 150_000;
/** Mínimo de texto para valer a pena chamar a IA (o mesmo do gerador local). */
export const MINIMO_TEXTO = 200;
/** Corpo bruto máximo em bytes: o texto no limite, com folga para acentos e os outros campos. */
export const LIMITE_CORPO_BYTES = 600_000;

export const ALVOS_IA = ["mapa", "questoes", "resumo", "cartoes"] as const;
export type AlvoIa = (typeof ALVOS_IA)[number];

const TAMANHOS: TamanhoResumo[] = ["curto", "medio", "detalhado"];

export interface PedidoIa {
  texto: string;
  titulo: string;
  quantidade: number;
  modo: Modo;
  alvo: AlvoIa;
  tamanho: TamanhoResumo;
}

export type Validacao =
  { ok: true; pedido: PedidoIa } | { ok: false; status: number; erro: string };

/** Confere o corpo de /api/gerar: alvo conhecido, texto entre o mínimo e o máximo, demais campos limitados. */
export function validarPedido(corpo: unknown): Validacao {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo))
    return { ok: false, status: 400, erro: "Requisição inválida." };
  const c = corpo as Record<string, unknown>;
  if (typeof c.alvo !== "string" || !(ALVOS_IA as readonly string[]).includes(c.alvo))
    return { ok: false, status: 400, erro: "Tipo de material inválido." };
  if (typeof c.texto !== "string")
    return { ok: false, status: 400, erro: "Envie o texto do material." };
  if (c.texto.length > LIMITE_TEXTO)
    return {
      ok: false,
      status: 413,
      erro: `Texto longo demais (máximo de ${LIMITE_TEXTO.toLocaleString("pt-BR")} caracteres).`,
    };
  if (c.texto.trim().length < MINIMO_TEXTO)
    return { ok: false, status: 400, erro: "Texto muito curto para gerar o material." };
  const titulo = typeof c.titulo === "string" && c.titulo.trim() ? c.titulo.trim() : "Material";
  return {
    ok: true,
    pedido: {
      texto: c.texto,
      titulo: titulo.slice(0, 200),
      quantidade: Math.min(Math.max(Math.round(Number(c.quantidade)) || 10, 3), 20),
      modo: c.modo === "concurseiro" ? "concurseiro" : "universitario",
      alvo: c.alvo as AlvoIa,
      tamanho: TAMANHOS.includes(c.tamanho as TamanhoResumo)
        ? (c.tamanho as TamanhoResumo)
        : "medio",
    },
  };
}

/** Token do cabeçalho `Authorization: Bearer <token>`, ou null. */
export function tokenDoCabecalho(valor: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(valor?.trim() ?? "");
  return m ? m[1] : null;
}

/** IP de quem chamou: o primeiro de x-forwarded-for (a Vercel preenche) ou x-real-ip. */
export function ipDaRequisicao(cabecalhos: Headers): string {
  const encaminhado = cabecalhos.get("x-forwarded-for")?.split(",")[0]?.trim();
  return encaminhado || cabecalhos.get("x-real-ip")?.trim() || "desconhecido";
}

export type ResultadoLimite = { permitido: true } | { permitido: false; tentarEmMs: number };

/**
 * Limite por janela deslizante guardado em memória. Em funções serverless cada instância
 * tem o próprio contador, então é só uma defesa extra: o limite que vale é o por usuário no banco.
 */
export class LimitadorJanela {
  private registros = new Map<string, number[]>();

  constructor(
    private maximo: number,
    private janelaMs: number,
    private maxChaves = 5_000,
  ) {}

  /** Conta uma chamada de `chave` em `agora` (ms) se ainda houver espaço na janela. */
  tentar(chave: string, agora: number): ResultadoLimite {
    const recentes = (this.registros.get(chave) ?? []).filter((t) => agora - t < this.janelaMs);
    if (recentes.length >= this.maximo) {
      this.registros.set(chave, recentes);
      return { permitido: false, tentarEmMs: this.janelaMs - (agora - recentes[0]) };
    }
    recentes.push(agora);
    this.registros.delete(chave); // reinsere no fim: o Map fica em ordem de uso
    this.registros.set(chave, recentes);
    if (this.registros.size > this.maxChaves) this.limpar(agora);
    return { permitido: true };
  }

  /** Remove chaves sem chamadas recentes e, se ainda passar do máximo, as mais antigas. */
  private limpar(agora: number) {
    for (const [chave, tempos] of this.registros)
      if (tempos.every((t) => agora - t >= this.janelaMs)) this.registros.delete(chave);
    for (const chave of this.registros.keys()) {
      if (this.registros.size <= this.maxChaves) break;
      this.registros.delete(chave);
    }
  }

  get tamanho() {
    return this.registros.size;
  }
}

/** Número inteiro positivo de uma variável de ambiente, ou o padrão. */
export function inteiroDoAmbiente(valor: string | undefined, padrao: number): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : padrao;
}
