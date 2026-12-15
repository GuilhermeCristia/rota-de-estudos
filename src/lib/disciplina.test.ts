import { describe, expect, it } from "vitest";
import { dia, registro } from "@/test/dados";
import { classeDaProva, conteudoDaDisciplina, provasComDias } from "./disciplina";
import type { Anexo, Anotacao, MapaMental, Questionario } from "./tipos";

const anexo = (materiaId: string, nome: string) =>
  registro<Anexo>({ materiaId, nome, tamanho: 1, local: true, caminho: nome });
const anotacao = (materiaId: string, data: string) =>
  registro<Anotacao>({ materiaId, texto: data, data });
const mapa = (materiaId?: string) =>
  registro<MapaMental>({ titulo: "m", materiaId, origem: "manual", raiz: { texto: "m" } });
const questionario = (materiaId?: string) =>
  registro<Questionario>({ titulo: "q", materiaId, origem: "manual", questoes: [] });

describe("disciplina", () => {
  it("conteudoDaDisciplina filtra pela matéria e ordena", () => {
    const c = conteudoDaDisciplina(
      "m1",
      [anexo("m1", "a.pdf"), anexo("m2", "x.pdf"), anexo("m1", "b.pdf")],
      [anotacao("m1", "2026-12-01"), anotacao("m1", "2026-12-05"), anotacao("m2", "2026-12-09")],
      [mapa("m1"), mapa(), mapa("m1")],
      [questionario("m2")],
    );
    expect(c.anexos.map((a) => a.dados.nome)).toEqual(["b.pdf", "a.pdf"]);
    expect(c.anotacoes.map((n) => n.dados.data)).toEqual(["2026-12-05", "2026-12-01"]);
    expect([c.nMapas, c.nQuestionarios]).toEqual([2, 0]);
  });

  it("provasComDias mantém as que já passaram, com dias negativos", () => {
    const r = provasComDias(
      {
        nome: "BD",
        peso: 1,
        cor: "#000",
        provas: [
          { nome: "P1", data: "2026-12-10" },
          { nome: "P2", data: "2026-12-20" },
        ],
      },
      dia(2026, 12, 14),
    );
    expect(r.map((p) => p.dias)).toEqual([-4, 6]);
  });

  it("classeDaProva", () => {
    expect(classeDaProva(-1)).toContain("line-through");
    expect(classeDaProva(14)).toBe("bg-ambar-claro text-ambar");
    expect(classeDaProva(15)).toBe("bg-papel text-tinta-suave");
  });
});
