import type { ConexaoMapa, NoMapa, TipoNo } from "./tipos";

/*
 * Layout do mapa mental desenhado em SVG: árvore da esquerda para a direita,
 * uma coluna por nível, folhas empilhadas e cada pai centrado nos filhos.
 */

export const LARGURA_NO = 220;
export const ESPACO_COLUNA = 290;
export const ALTURA_LINHA = 19;
export const PAD_V = 12;
export const ALTURA_SELO = 14;
export const ESPACO_V = 14;
export const PALETA = [
  "#5b3df5",
  "#0e7fa6",
  "#0b7a53",
  "#b45309",
  "#c8102e",
  "#be185d",
  "#7c3aed",
  "#55516f",
];

export interface NoPosicionado {
  no: NoMapa;
  caminho: string;
  linhas: string[];
  x: number;
  y: number;
  altura: number;
  profundidade: number;
  cor: string;
  temFilhos: boolean;
  recolhido: boolean;
  pai?: NoPosicionado;
}

/** Quebra o texto em linhas de até `max` caracteres; mais de 4 linhas vira 3 + reticências. */
export function quebrarTexto(texto: string, max: number) {
  const palavras = texto.split(/\s+/);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    if ((atual + " " + p).trim().length > max && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = (atual + " " + p).trim();
  }
  if (atual) linhas.push(atual);
  if (linhas.length > 4) return [...linhas.slice(0, 3), linhas[3] + "…"];
  return linhas;
}

/** Posiciona os nós visíveis (os filhos de caminhos em `recolhidos` ficam de fora). */
export function layoutMapa(raiz: NoMapa, recolhidos: Set<string>) {
  const nos: NoPosicionado[] = [];
  let cursorY = 0;

  function visitar(
    no: NoMapa,
    caminho: string,
    prof: number,
    cor: string,
    pai?: NoPosicionado,
  ): NoPosicionado {
    const linhas = quebrarTexto(no.texto, prof === 0 ? 22 : 30);
    const altura = linhas.length * ALTURA_LINHA + PAD_V * 2 + (no.tipo ? ALTURA_SELO : 0);
    const filhos = no.filhos ?? [];
    const recolhido = recolhidos.has(caminho);
    const item: NoPosicionado = {
      no,
      caminho,
      linhas,
      x: prof * ESPACO_COLUNA,
      y: 0,
      altura,
      profundidade: prof,
      cor,
      temFilhos: filhos.length > 0,
      recolhido,
      pai,
    };
    nos.push(item);
    if (filhos.length && !recolhido) {
      const posicionados = filhos.map((f, i) =>
        visitar(f, `${caminho}.${i}`, prof + 1, prof === 0 ? PALETA[i % PALETA.length] : cor, item),
      );
      const primeiro = posicionados[0];
      const ultimo = posicionados[posicionados.length - 1];
      item.y = (primeiro.y + primeiro.altura / 2 + ultimo.y + ultimo.altura / 2) / 2 - altura / 2;
    } else {
      item.y = cursorY;
      cursorY += altura + ESPACO_V;
    }
    return item;
  }

  visitar(raiz, "0", 0, "var(--destaque)");
  const minY = Math.min(...nos.map((n) => n.y));
  nos.forEach((n) => (n.y -= minY));
  const altura = Math.max(...nos.map((n) => n.y + n.altura));
  const largura = Math.max(...nos.map((n) => n.x)) + LARGURA_NO;
  return { nos, largura, altura };
}

/** Caminhos dos ramos principais (para "Só ramos principais"). */
export function caminhosNivel1(raiz: NoMapa) {
  return new Set((raiz.filhos ?? []).map((_, i) => `0.${i}`));
}

/** Sub-ramos de nível 2 que têm filhos (recolhidos ao abrir mapas grandes). */
export function caminhosNivel2ComFilhos(raiz: NoMapa) {
  const s = new Set<string>();
  raiz.filhos?.forEach((r, i) =>
    r.filhos?.forEach((f, j) => f.filhos?.length && s.add(`0.${i}.${j}`)),
  );
  return s;
}

export function tiposPresentes(no: NoMapa, s = new Set<TipoNo>()) {
  if (no.tipo) s.add(no.tipo);
  no.filhos?.forEach((f) => tiposPresentes(f, s));
  return s;
}

/** Conexões cujos dois nós estão visíveis (não recolhidos). */
export function ligacoesVisiveis(nos: NoPosicionado[], conexoes: ConexaoMapa[]) {
  const porTexto = new Map(nos.map((n) => [n.no.texto, n]));
  return conexoes.flatMap((c) => {
    const de = porTexto.get(c.de);
    const para = porTexto.get(c.para);
    return de && para ? [{ c, de, para }] : [];
  });
}

/** Textos do tema central até o nó (para o "caminho" no painel de detalhe). */
export function trilha(n?: NoPosicionado): string[] {
  return n ? [...trilha(n.pai), n.no.texto] : [];
}

/** Curva do pai até o filho (da borda direita do pai à borda esquerda do filho). */
export function curvaRamo(n: NoPosicionado) {
  const p = n.pai!;
  const x1 = p.x + LARGURA_NO;
  const y1 = p.y + p.altura / 2;
  const x2 = n.x;
  const y2 = n.y + n.altura / 2;
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

/** Curva de uma conexão pela lateral direita dos dois nós, com a posição do rótulo. */
export function curvaConexao(de: NoPosicionado, para: NoPosicionado) {
  const x1 = de.x + LARGURA_NO;
  const y1 = de.y + de.altura / 2;
  const x2 = para.x + LARGURA_NO;
  const y2 = para.y + para.altura / 2;
  const bojo = Math.max(x1, x2) + 50 + Math.min(Math.abs(y2 - y1) / 6, 90);
  const mx = (x1 + x2) / 2 + (bojo - (x1 + x2) / 2) * 0.75;
  const my = (y1 + y2) / 2;
  return { d: `M${x1} ${y1} C${bojo} ${y1}, ${bojo} ${y2}, ${x2} ${y2}`, mx, my };
}

/** Nome de arquivo a partir do título ("Atos – Atributos" → "atos-atributos"). */
export function nomeDeArquivo(titulo: string, extensao: string) {
  return `${titulo.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "mapa-mental"}.${extensao}`;
}
