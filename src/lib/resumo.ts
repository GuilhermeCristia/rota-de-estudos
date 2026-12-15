import { normalizarTexto, palavrasChave, semAcento } from "./gerador";
import { classificar, tituloDeRamo } from "./mapa";
import {
  extrairDefinicoes,
  extrairFrases,
  extrairListas,
  maiuscula,
  semPontoFinal,
  type Frase,
} from "./questoes";
import type { Resumo, TamanhoResumo } from "./tipos";

/*
 * Resumos de estudo: geração local (extrativa, sem IA), validação de resumos
 * vindos da IA e exportação (Markdown e página para imprimir / salvar em PDF).
 *
 * O resumidor local escolhe, em cada seção do material, as frases com mais
 * termos-chave, descartando as muito parecidas com uma já escolhida (redundância),
 * e mantém a ordem original. Conceitos vêm das definições, "atenção" das frases
 * com exceções/negações e as perguntas de revisão dos conceitos e listas.
 */

export const TAMANHOS: Record<
  TamanhoResumo,
  { rotulo: string; descricao: string; secoes: number; pontos: number }
> = {
  curto: { rotulo: "Curto", descricao: "cerca de 1 página", secoes: 5, pontos: 3 },
  medio: { rotulo: "Médio", descricao: "2 a 3 páginas", secoes: 8, pontos: 5 },
  detalhado: {
    rotulo: "Detalhado",
    descricao: "cobre tudo, com mais pontos",
    secoes: 12,
    pontos: 8,
  },
};

/* ---------- geração local ---------- */

function palavras(f: string) {
  return new Set((f.match(/[\p{L}\d]{4,}/gu) ?? []).map(semAcento));
}

/** Semelhança de Jaccard entre frases: acima de 0,5 é praticamente a mesma ideia. */
function parecidas(a: Set<string>, b: Set<string>) {
  let comum = 0;
  a.forEach((x) => b.has(x) && comum++);
  return comum / Math.max(1, a.size + b.size - comum) > 0.5;
}

function escolherFrases(frases: Frase[], n: number, jaUsadas: Set<string>[]) {
  const escolhidas: Frase[] = [];
  for (const f of [...frases].sort((a, b) => b.pontos - a.pontos)) {
    if (escolhidas.length >= n) break;
    const p = palavras(f.texto);
    if (jaUsadas.some((u) => parecidas(u, p))) continue;
    jaUsadas.push(p);
    escolhidas.push(f);
  }
  return escolhidas.sort((a, b) => a.i - b.i);
}

export function gerarResumoLocal(
  textoBruto: string,
  titulo: string,
  tamanho: TamanhoResumo,
): Omit<Resumo, "materiaId"> {
  const cfg = TAMANHOS[tamanho];
  const texto = normalizarTexto(textoBruto);
  const chaves = palavrasChave(texto, 60);
  const lista = extrairFrases(texto, new Set(chaves.map(semAcento)));
  const defs = extrairDefinicoes(lista);
  const listas = extrairListas(texto, lista);

  // seções do próprio material; sem títulos, blocos de frases em ordem
  let grupos: { titulo: string; frases: Frase[] }[] = [];
  const nomes = [...new Set(lista.map((f) => f.secao).filter((s): s is string => !!s))];
  if (nomes.length >= 2) {
    grupos = nomes.map((s) => ({
      titulo: tituloDeRamo(s),
      frases: lista.filter((f) => f.secao === s),
    }));
  } else {
    const porBloco = Math.max(6, Math.ceil(lista.length / cfg.secoes));
    for (let i = 0; i < lista.length; i += porBloco)
      grupos.push({ titulo: `Parte ${grupos.length + 1}`, frases: lista.slice(i, i + porBloco) });
  }
  // muitas seções: fica com as de mais conteúdo, na ordem original
  if (grupos.length > cfg.secoes) {
    const peso = (g: (typeof grupos)[number]) => g.frases.reduce((t, f) => t + f.pontos, 0);
    const melhores = new Set([...grupos].sort((a, b) => peso(b) - peso(a)).slice(0, cfg.secoes));
    grupos = grupos.filter((g) => melhores.has(g));
  }

  const usadas: Set<string>[] = [];
  const secoes = grupos
    .map((g) => ({
      titulo: g.titulo,
      pontos: escolherFrases(g.frases, cfg.pontos, usadas).map((f) => f.texto),
    }))
    .filter((s) => s.pontos.length);

  const conceitos = defs
    .slice(0, tamanho === "curto" ? 6 : 14)
    .map((d) => ({ termo: maiuscula(d.termo), definicao: semPontoFinal(d.definicao) }));
  const atencao = lista
    .filter((f) => classificar(f.texto) === "atencao")
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, tamanho === "curto" ? 3 : 6)
    .sort((a, b) => a.i - b.i)
    .map((f) => f.texto);
  const revisao = [
    // "O que são relógios lógicos?" — plural pela primeira palavra (o núcleo do termo em português)
    ...defs
      .slice(0, 4)
      .map(
        (d) =>
          `O que ${/s$/i.test(d.termo.split(/\s+/)[0]) ? "são" : "é"} ${d.termo.charAt(0).toLowerCase()}${d.termo.slice(1)}?`,
      ),
    ...listas.slice(0, 2).map((l) => `Quais são os itens de "${l.cabecalho}"?`),
  ];
  const temas = secoes.map((s) => s.titulo.toLowerCase()).filter((t) => !/^parte \d/.test(t));
  const visaoGeral = [
    lista[0]?.texto,
    temas.length > 1
      ? `O material aborda ${temas.slice(0, -1).join(", ")} e ${temas[temas.length - 1]}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return { titulo, origem: "local", tamanho, visaoGeral, secoes, conceitos, atencao, revisao };
}

/* ---------- validação (resposta da IA) ---------- */

const txt = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
const lista = (v: unknown, max: number, tam: number) =>
  Array.isArray(v)
    ? v
        .map((x) => txt(x, tam))
        .filter(Boolean)
        .slice(0, max)
    : [];

export function normalizarResumo(
  e: Record<string, unknown>,
  titulo: string,
  tamanho: TamanhoResumo,
): Omit<Resumo, "materiaId"> | null {
  const secoes = (Array.isArray(e.secoes) ? e.secoes : [])
    .map((s) => {
      const r = (s ?? {}) as Record<string, unknown>;
      return {
        titulo: txt(r.titulo, 120),
        pontos: lista(r.pontos, 12, 600),
        destaque: txt(r.destaque, 400) || undefined,
      };
    })
    .filter((s) => s.titulo && s.pontos.length)
    .slice(0, 14);
  if (!secoes.length) return null;
  const conceitos = (Array.isArray(e.conceitos) ? e.conceitos : [])
    .map((c) => {
      const r = (c ?? {}) as Record<string, unknown>;
      return { termo: txt(r.termo, 80), definicao: txt(r.definicao, 400) };
    })
    .filter((c) => c.termo && c.definicao)
    .slice(0, 20);
  return {
    titulo,
    origem: "ia",
    tamanho,
    visaoGeral: txt(e.visaoGeral, 1200),
    secoes,
    conceitos,
    atencao: lista(e.atencao, 8, 500),
    revisao: lista(e.revisao, 8, 300),
  };
}

/* ---------- exportação ---------- */

export function minutosDeLeitura(r: Resumo) {
  const total = [
    r.visaoGeral,
    ...r.secoes.flatMap((s) => [s.titulo, ...s.pontos, s.destaque ?? ""]),
    ...r.conceitos.flatMap((c) => [c.termo, c.definicao]),
    ...r.atencao,
  ]
    .join(" ")
    .split(/\s+/).length;
  return Math.max(1, Math.round(total / 200));
}

export function resumoParaMarkdown(r: Resumo) {
  const l: string[] = [`# ${r.titulo}`, "", `> ${r.visaoGeral}`, ""];
  for (const s of r.secoes) {
    l.push(`## ${s.titulo}`, "");
    if (s.destaque) l.push(`**${s.destaque}**`, "");
    s.pontos.forEach((p) => l.push(`- ${p}`));
    l.push("");
  }
  if (r.conceitos.length) {
    l.push("## Conceitos-chave", "");
    r.conceitos.forEach((c) => l.push(`- **${c.termo}:** ${c.definicao}`));
    l.push("");
  }
  if (r.atencao.length) {
    l.push("## Atenção", "");
    r.atencao.forEach((a) => l.push(`- ⚠ ${a}`));
    l.push("");
  }
  if (r.revisao.length) {
    l.push("## Para revisar", "");
    r.revisao.forEach((q, i) => l.push(`${i + 1}. ${q}`));
  }
  return l.join("\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Página independente, sempre clara, para imprimir ou "Salvar como PDF". */
export function resumoParaHtml(r: Resumo) {
  const secoes = r.secoes
    .map(
      (s) =>
        `<section><h2>${esc(s.titulo)}</h2>${s.destaque ? `<p class="destaque">${esc(s.destaque)}</p>` : ""}<ul>${s.pontos
          .map((p) => `<li>${esc(p)}</li>`)
          .join("")}</ul></section>`,
    )
    .join("");
  const conceitos = r.conceitos.length
    ? `<section><h2>Conceitos-chave</h2><dl>${r.conceitos.map((c) => `<dt>${esc(c.termo)}</dt><dd>${esc(c.definicao)}</dd>`).join("")}</dl></section>`
    : "";
  const atencao = r.atencao.length
    ? `<section class="atencao"><h2>⚠ Atenção</h2><ul>${r.atencao.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></section>`
    : "";
  const revisao = r.revisao.length
    ? `<section><h2>Para revisar</h2><ol>${r.revisao.map((q) => `<li>${esc(q)}</li>`).join("")}</ol></section>`
    : "";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(r.titulo)} — resumo</title>
<style>
  @page { margin: 18mm 16mm; }
  body { font-family: "Segoe UI", system-ui, sans-serif; color: #16132b; line-height: 1.55; max-width: 760px; margin: 0 auto; padding: 24px; font-size: 11.5pt; }
  header { border-bottom: 3px solid #5b3df5; padding-bottom: 10px; margin-bottom: 18px; }
  h1 { font-size: 22pt; margin: 0 0 4px; } .meta { color: #55516f; font-size: 9.5pt; }
  .visao { background: #eeeaff; border-left: 4px solid #5b3df5; padding: 10px 14px; border-radius: 6px; }
  h2 { font-size: 13.5pt; color: #4325d6; margin: 20px 0 6px; break-after: avoid; }
  section { break-inside: avoid-page; } ul, ol { margin: 4px 0; padding-left: 20px; } li { margin: 3px 0; }
  .destaque { font-weight: 600; border-left: 3px solid #e8590c; padding-left: 10px; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; } dt { font-weight: 700; } dd { margin: 0; }
  .atencao { background: #fde7ea; border-radius: 6px; padding: 4px 14px 8px; } .atencao h2 { color: #c8102e; }
  footer { margin-top: 28px; color: #55516f; font-size: 8.5pt; text-align: center; }
</style></head><body>
<header><h1>${esc(r.titulo)}</h1><div class="meta">Resumo ${TAMANHOS[r.tamanho].rotulo.toLowerCase()} · ${r.origem === "ia" ? "gerado com IA" : "gerado automaticamente"} · Rota de Estudos</div></header>
${r.visaoGeral ? `<p class="visao">${esc(r.visaoGeral)}</p>` : ""}${secoes}${conceitos}${atencao}${revisao}
<footer>Rota de Estudos · resumo gerado a partir do seu material — confira os pontos com o original.</footer>
</body></html>`;
}
