import { describe, expect, it } from "vitest";
import {
  achatar,
  deslocar,
  fimDoBloco,
  inserirDepois,
  itemVazio,
  juntarImportados,
  montar,
  mover,
  removerBloco,
  type ItemTopico,
} from "./topicos";

/** Lista a partir de "texto:nivel" (ids = textos, para comparar fácil). */
function lista(...specs: string[]): ItemTopico[] {
  return specs.map((s) => {
    const [texto, nivel] = s.split(":");
    return { id: texto, texto, nivel: Number(nivel) };
  });
}
const resumo = (l: ItemTopico[]) => l.map((i) => `${i.texto}:${i.nivel}`);

const BASE = lista("A:0", "A1:1", "A2:1", "A2a:2", "B:0", "B1:1");

describe("achatar e montar", () => {
  it("vão e voltam sem perder a estrutura", () => {
    const raiz = {
      texto: "Tema",
      filhos: [
        { texto: "A", tipo: "dado" as const, filhos: [{ texto: "A1", detalhe: "explica" }] },
        { texto: "B" },
      ],
    };
    const itens = achatar(raiz);
    expect(resumo(itens)).toEqual(["A:0", "A1:1", "B:0"]);
    expect(montar("Tema", itens)).toEqual(raiz);
  });

  it("montar usa reticências em tópico vazio e título padrão", () => {
    expect(montar("  ", lista(":0"))).toEqual({ texto: "Mapa mental", filhos: [{ texto: "…" }] });
  });
});

describe("operações na lista", () => {
  it("fimDoBloco inclui os descendentes", () => {
    expect(fimDoBloco(BASE, 0)).toBe(4);
    expect(fimDoBloco(BASE, 2)).toBe(4);
    expect(fimDoBloco(BASE, 4)).toBe(6);
  });

  it("inserirDepois: filho logo abaixo, irmão depois do bloco", () => {
    const filho = { ...itemVazio(1), texto: "N" };
    expect(resumo(inserirDepois(BASE, 0, filho))[1]).toBe("N:1");
    const irmao = { ...itemVazio(0), texto: "N" };
    expect(resumo(inserirDepois(BASE, 0, irmao))[4]).toBe("N:0");
  });

  it("deslocar recua com os descendentes e respeita os limites", () => {
    expect(resumo(deslocar(BASE, 2, -1))).toEqual(["A:0", "A1:1", "A2:0", "A2a:1", "B:0", "B1:1"]);
    expect(deslocar(BASE, 0, 1)).toBe(BASE); // primeiro item não tem onde se apoiar
    expect(deslocar(BASE, 1, 1)).toBe(BASE); // não há irmão acima de A1
    expect(deslocar(BASE, 0, -1)).toBe(BASE); // já está no nível 0
    expect(resumo(deslocar(BASE, 2, 1))).toEqual(["A:0", "A1:1", "A2:2", "A2a:3", "B:0", "B1:1"]);
  });

  it("mover troca blocos irmãos e não sai do pai", () => {
    expect(resumo(mover(BASE, 4, -1))).toEqual(["B:0", "B1:1", "A:0", "A1:1", "A2:1", "A2a:2"]);
    expect(resumo(mover(BASE, 1, 1))).toEqual(["A:0", "A2:1", "A2a:2", "A1:1", "B:0", "B1:1"]);
    expect(mover(BASE, 0, -1)).toBe(BASE);
    expect(mover(BASE, 2, 1)).toBe(BASE); // A2 é o último filho de A
  });

  it("removerBloco apaga o bloco e nunca deixa a lista vazia", () => {
    expect(resumo(removerBloco(BASE, 0))).toEqual(["B:0", "B1:1"]);
    const unica = removerBloco(lista("A:0", "A1:1"), 0);
    expect(unica).toHaveLength(1);
    expect(unica[0]).toMatchObject({ nivel: 0, texto: "" });
  });

  it("juntarImportados substitui a lista vazia e acrescenta nas outras", () => {
    const novos = lista("X:0");
    expect(juntarImportados([itemVazio()], novos)).toBe(novos);
    expect(resumo(juntarImportados(BASE, novos))).toHaveLength(7);
    expect(juntarImportados(BASE, [])).toBe(BASE);
  });
});
