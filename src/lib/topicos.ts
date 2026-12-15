import type { NoMapa, TipoNo } from "./tipos";

/*
 * Lista "achatada" de tópicos usada pelo editor de mapa mental: cada item tem um
 * nível de recuo (como num editor de tópicos) e a árvore é montada a partir dela.
 * As operações são puras: recebem a lista e devolvem uma nova (ou a mesma, se a
 * operação não for possível).
 */

export interface ItemTopico {
  id: string;
  nivel: number; // 0 = ramo principal
  texto: string;
  tipo?: TipoNo;
  detalhe?: string;
}

let contador = 0;
const idDeTopico = () => `n${Date.now().toString(36)}${(contador++).toString(36)}`;

export const itemVazio = (nivel = 0): ItemTopico => ({ id: idDeTopico(), nivel, texto: "" });

/** Árvore → lista (a raiz não entra; os filhos dela são o nível 0). */
export function achatar(raiz: NoMapa): ItemTopico[] {
  const itens: ItemTopico[] = [];
  const visitar = (no: NoMapa, nivel: number) => {
    itens.push({ id: idDeTopico(), nivel, texto: no.texto, tipo: no.tipo, detalhe: no.detalhe });
    no.filhos?.forEach((f) => visitar(f, nivel + 1));
  };
  raiz.filhos?.forEach((f) => visitar(f, 0));
  return itens;
}

/** Lista → árvore com o título como raiz. */
export function montar(titulo: string, itens: ItemTopico[]): NoMapa {
  const raiz: NoMapa = { texto: titulo.trim() || "Mapa mental", filhos: [] };
  const pilha: { nivel: number; no: NoMapa }[] = [{ nivel: -1, no: raiz }];
  for (const it of itens) {
    const no: NoMapa = { texto: it.texto.trim() || "…" };
    if (it.tipo) no.tipo = it.tipo;
    if (it.detalhe?.trim()) no.detalhe = it.detalhe.trim();
    while (pilha[pilha.length - 1].nivel >= it.nivel) pilha.pop();
    (pilha[pilha.length - 1].no.filhos ??= []).push(no);
    pilha.push({ nivel: it.nivel, no });
  }
  return raiz;
}

/** Fim (exclusivo) do bloco do item i: ele e todos os seus descendentes. */
export function fimDoBloco(itens: ItemTopico[], i: number) {
  let j = i + 1;
  while (j < itens.length && itens[j].nivel > itens[i].nivel) j++;
  return j;
}

/** Insere `novo` depois do item i: um filho entra logo abaixo do pai; um irmão, depois de todo o bloco. */
export function inserirDepois(lista: ItemTopico[], i: number, novo: ItemTopico) {
  const pos = novo.nivel > lista[i].nivel ? i + 1 : fimDoBloco(lista, i);
  return [...lista.slice(0, pos), novo, ...lista.slice(pos)];
}

/** Recua (+1) ou avança (−1) o item i junto com os descendentes. */
export function deslocar(lista: ItemTopico[], i: number, delta: 1 | -1) {
  const it = lista[i];
  if (delta === 1 && (i === 0 || lista[i - 1].nivel < it.nivel)) return lista; // precisa de um tópico acima no mesmo nível
  if (delta === -1 && it.nivel === 0) return lista;
  const fim = fimDoBloco(lista, i);
  return lista.map((x, k) => (k >= i && k < fim ? { ...x, nivel: x.nivel + delta } : x));
}

/** Troca o bloco do item i com o bloco irmão anterior (−1) ou seguinte (+1). */
export function mover(lista: ItemTopico[], i: number, direcao: 1 | -1) {
  const nivel = lista[i].nivel;
  const fim = fimDoBloco(lista, i);
  if (direcao === -1) {
    let p = i - 1;
    while (p >= 0 && lista[p].nivel > nivel) p--;
    if (p < 0 || lista[p].nivel !== nivel) return lista;
    return [
      ...lista.slice(0, p),
      ...lista.slice(i, fim),
      ...lista.slice(p, i),
      ...lista.slice(fim),
    ];
  }
  if (fim >= lista.length || lista[fim].nivel !== nivel) return lista;
  const fimProx = fimDoBloco(lista, fim);
  return [
    ...lista.slice(0, i),
    ...lista.slice(fim, fimProx),
    ...lista.slice(i, fim),
    ...lista.slice(fimProx),
  ];
}

/** Apaga o item i e os descendentes; a lista nunca fica vazia. */
export function removerBloco(lista: ItemTopico[], i: number) {
  const resto = [...lista.slice(0, i), ...lista.slice(fimDoBloco(lista, i))];
  return resto.length ? resto : [itemVazio()];
}

/** Junta tópicos importados: substituem a lista se ela só tem um item vazio. */
export function juntarImportados(lista: ItemTopico[], novos: ItemTopico[]) {
  if (!novos.length) return lista;
  return lista.length === 1 && !lista[0].texto ? novos : [...lista, ...novos];
}
