import { describe, expect, it } from "vitest";
import { TEXTO_LICITACOES, TEXTO_REDES } from "@/test/fixtures";
import { semAcento } from "./material";
import { gerarResumoLocal, normalizarResumo, resumoParaMarkdown, TAMANHOS } from "./resumo";
import type { TamanhoResumo } from "./tipos";

const TAMANHOS_ORDEM: TamanhoResumo[] = ["curto", "medio", "detalhado"];
// 9 seções: mais do que cabe no resumo curto (5) e no médio (8)
const MATERIAL = `${TEXTO_REDES}\n${TEXTO_LICITACOES}`;
const resumos = Object.fromEntries(
  TAMANHOS_ORDEM.map((t) => [t, gerarResumoLocal(MATERIAL, "Redes e licitações", t)]),
) as Record<TamanhoResumo, ReturnType<typeof gerarResumoLocal>>;

const totalPontos = (t: TamanhoResumo) =>
  resumos[t].secoes.reduce((n, s) => n + s.pontos.length, 0);
const plano = (s: string) => semAcento(s).replace(/\s+/g, " ");

describe("gerarResumoLocal", () => {
  it.each(TAMANHOS_ORDEM)("respeita os limites de seções e pontos do tamanho %s", (t) => {
    const r = resumos[t];
    expect(r.tamanho).toBe(t);
    expect(r.origem).toBe("local");
    expect(r.secoes.length).toBeGreaterThan(0);
    expect(r.secoes.length).toBeLessThanOrEqual(TAMANHOS[t].secoes);
    for (const s of r.secoes) {
      expect(s.pontos.length).toBeGreaterThan(0);
      expect(s.pontos.length).toBeLessThanOrEqual(TAMANHOS[t].pontos);
    }
  });

  it("resumos maiores cobrem mais seções e mais pontos", () => {
    expect(resumos.curto.secoes).toHaveLength(5);
    expect(resumos.medio.secoes).toHaveLength(8);
    expect(resumos.detalhado.secoes).toHaveLength(9);
    expect(totalPontos("curto")).toBeLessThan(totalPontos("medio"));
    expect(totalPontos("medio")).toBeLessThanOrEqual(totalPontos("detalhado"));
  });

  it("limita conceitos e alertas no resumo curto", () => {
    expect(resumos.curto.conceitos.length).toBeLessThanOrEqual(6);
    expect(resumos.curto.atencao.length).toBeLessThanOrEqual(3);
    expect(resumos.detalhado.conceitos.length).toBeGreaterThan(resumos.curto.conceitos.length);
  });

  it("é extrativo: todo ponto é uma frase do material, na ordem original", () => {
    const fonte = plano(MATERIAL);
    for (const t of TAMANHOS_ORDEM) {
      for (const s of resumos[t].secoes) {
        const posicoes = s.pontos.map((p) => fonte.indexOf(plano(p)));
        expect(posicoes.every((i) => i >= 0)).toBe(true);
        expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
      }
    }
  });

  it("não repete pontos", () => {
    const pontos = resumos.detalhado.secoes.flatMap((s) => s.pontos);
    expect(new Set(pontos).size).toBe(pontos.length);
  });

  it("usa os títulos das seções e mantém a ordem do material", () => {
    expect(resumos.detalhado.secoes.map((s) => s.titulo)).toEqual([
      "Modelo OSI",
      "Protocolo TCP",
      "Protocolo UDP",
      "Endereçamento IP",
      "Segurança em redes",
      expect.stringMatching(/princípios$/),
      expect.stringMatching(/modalidades$/),
      expect.stringMatching(/prazos$/),
      expect.stringMatching(/fases$/),
    ]);
  });

  it("monta conceitos a partir das definições, sem ponto final", () => {
    const pregao = resumos.detalhado.conceitos.find((c) => c.termo === "Pregão");
    expect(pregao?.definicao.toLowerCase()).toBe(
      "a modalidade de licitação usada para a aquisição de bens e serviços comuns",
    );
  });

  it("separa alertas e cria perguntas de revisão", () => {
    expect(resumos.medio.atencao.some((a) => /não faz controle de fluxo/.test(a))).toBe(true);
    expect(resumos.medio.revisao).toContain("O que é modelo OSI?");
    expect(resumos.medio.revisao.every((p) => p.endsWith("?"))).toBe(true);
  });

  it("abre a visão geral com a primeira frase e os temas", () => {
    expect(resumos.curto.visaoGeral).toMatch(/^O modelo OSI é um modelo de referência/);
    expect(resumos.curto.visaoGeral).toContain("O material aborda");
  });

  it("sem títulos, divide o material em partes", () => {
    const corrido = TEXTO_REDES.split("\n")
      .filter((l) => !/^\d\. /.test(l))
      .join(" ");
    const r = gerarResumoLocal(corrido, "Redes", "medio");
    expect(r.secoes.length).toBeGreaterThan(0);
    expect(r.secoes.every((s) => /^Parte \d+$/.test(s.titulo))).toBe(true);
    expect(r.visaoGeral).not.toContain("O material aborda");
  });
});

describe("normalizarResumo", () => {
  it("aceita uma resposta da IA bem formada e limpa os espaços", () => {
    const r = normalizarResumo(
      {
        visaoGeral: "  Visão   geral do material. ",
        secoes: [{ titulo: "TCP", pontos: ["Garante a entrega.", "", 3], destaque: "Confiável" }],
        conceitos: [{ termo: "TCP", definicao: "Protocolo orientado à conexão" }],
        atencao: ["Não confunda TCP com UDP."],
        revisao: ["O que é TCP?"],
      },
      "Redes",
      "curto",
    );
    expect(r).not.toBeNull();
    expect(r!.visaoGeral).toBe("Visão geral do material.");
    expect(r!.secoes[0].pontos).toEqual(["Garante a entrega."]);
    expect(r!.origem).toBe("ia");
  });

  it("recusa resposta sem conteúdo", () => {
    expect(normalizarResumo({}, "Redes", "curto")).toBeNull();
  });
});

describe("resumoParaMarkdown", () => {
  it("exporta título, seções e conceitos", () => {
    const md = resumoParaMarkdown(resumos.curto);
    expect(md).toMatch(/^# Redes e licitações/);
    expect(md).toContain("## Modelo OSI");
    expect(md).toContain("- ");
  });
});
