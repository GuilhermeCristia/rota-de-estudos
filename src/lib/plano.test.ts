import { describe, expect, it } from "vitest";
import { dia, materia, perfil } from "@/test/dados";
import {
  contarPorMateria,
  materiaParaEdicao,
  materiaParaSalvar,
  provasFuturas,
  dataDoConcurso,
  diasAte,
  fimDoSemestre,
  gerarCronograma,
  proximaProva,
  proximasProvas,
  provasDaMateria,
  textoDias,
} from "./plano";
import type { BlocoEstudo } from "./plano";

const HOJE = dia(2026, 3, 2); // segunda-feira

/** Blocos de cada matéria na semana inteira. */
function blocosPorMateria(grade: Record<number, BlocoEstudo[]>) {
  const contagem: Record<string, number> = {};
  for (const b of Object.values(grade).flat())
    contagem[b.materiaId] = (contagem[b.materiaId] ?? 0) + 1;
  return contagem;
}

describe("gerarCronograma", () => {
  it("cria um dia vazio para cada dia disponível quando não há matérias", () => {
    expect(gerarCronograma(perfil({ diasDisponiveis: [5, 1, 3] }), [], HOJE)).toEqual({
      1: [],
      3: [],
      5: [],
    });
  });

  it("não cria nada sem dias disponíveis", () => {
    expect(gerarCronograma(perfil({ diasDisponiveis: [] }), [materia("a")], HOJE)).toEqual({});
  });

  it("distribui a meta semanal proporcionalmente ao peso", () => {
    // 8 h = 480 min em blocos de 45 min: peso 1 → 480/4/45 ≈ 3 blocos; peso 3 → 8 blocos
    const grade = gerarCronograma(
      perfil({ metaHorasSemana: 8 }),
      [materia("leve", { peso: 1 }), materia("pesada", { peso: 3 })],
      HOJE,
    );
    expect(blocosPorMateria(grade)).toEqual({ leve: 3, pesada: 8 });
    expect(
      Object.values(grade)
        .flat()
        .every((b) => b.minutos === 45),
    ).toBe(true);
  });

  it("limita o peso entre 1 e 5", () => {
    const grade = gerarCronograma(
      perfil({ metaHorasSemana: 6 }),
      [materia("a", { peso: 50 }), materia("b", { peso: 0 })],
      HOJE,
    );
    // pesos efetivos 5 e 1: 360 min → 6,67 e 1,33 blocos
    expect(blocosPorMateria(grade)).toEqual({ a: 7, b: 1 });
  });

  it("dobra o peso de matérias com prova em até 14 dias", () => {
    const comProva = (data: string) =>
      blocosPorMateria(
        gerarCronograma(
          perfil({ metaHorasSemana: 8 }),
          [
            materia("prova", { peso: 1, provas: [{ nome: "P1", data }] }),
            materia("outra", { peso: 3 }),
          ],
          HOJE,
        ),
      );
    // peso 1×2 = 2 contra 3: 480 × 2/5 / 45 ≈ 4 blocos
    expect(comProva("2026-03-16")).toEqual({ prova: 4, outra: 6 }); // 14 dias
    expect(comProva("2026-03-02")).toEqual({ prova: 4, outra: 6 }); // hoje
    expect(comProva("2026-03-17")).toEqual({ prova: 3, outra: 8 }); // 15 dias: peso normal
    expect(comProva("2026-03-01")).toEqual({ prova: 3, outra: 8 }); // prova que já passou
  });

  it("dá pelo menos um bloco a cada matéria", () => {
    const grade = gerarCronograma(
      perfil({ metaHorasSemana: 1 }),
      [materia("a", { peso: 5 }), materia("b", { peso: 1 }), materia("c", { peso: 1 })],
      HOJE,
    );
    expect(Object.keys(blocosPorMateria(grade)).sort()).toEqual(["a", "b", "c"]);
  });

  it("usa só os dias disponíveis e espalha os blocos entre eles", () => {
    const grade = gerarCronograma(
      perfil({ diasDisponiveis: [2, 4], metaHorasSemana: 6 }),
      [materia("a"), materia("b")],
      HOJE,
    );
    expect(Object.keys(grade)).toEqual(["2", "4"]);
    expect(Math.abs(grade[2].length - grade[4].length)).toBeLessThanOrEqual(1);
  });

  it("concurseiro usa blocos de 50 min alternando teoria, questões e revisão", () => {
    const grade = gerarCronograma(
      perfil({ modo: "concurseiro", diasDisponiveis: [1], metaHorasSemana: 3 }),
      [materia("a")],
      HOJE,
    );
    expect(grade[1].map((b) => [b.minutos, b.tipo])).toEqual([
      [50, "teoria"],
      [50, "questões"],
      [50, "revisão"],
      [50, "teoria"],
    ]);
  });
});

describe("provas", () => {
  const m = {
    nome: "Cálculo",
    peso: 2,
    cor: "#000",
    provas: [
      { nome: "P2", data: "2026-04-20" },
      { nome: "P1", data: "2026-02-10" },
      { nome: "Sem data", data: "" },
    ],
    dataProva: "2026-03-10",
  };

  it("diasAte conta dias inteiros a partir de hoje", () => {
    expect(diasAte("2026-03-02", HOJE)).toBe(0);
    expect(diasAte("2026-03-03", HOJE)).toBe(1);
    expect(diasAte("2026-02-28", HOJE)).toBe(-2);
    expect(diasAte(undefined, HOJE)).toBeNull();
  });

  it("provasDaMateria ordena por data, inclui a prova do formato antigo e ignora sem data", () => {
    expect(provasDaMateria(m).map((p) => p.nome)).toEqual(["P1", "Prova", "P2"]);
  });

  it("proximaProva ignora as que já passaram", () => {
    expect(proximaProva(m, HOJE)).toEqual({ nome: "Prova", data: "2026-03-10", dias: 8 });
    expect(proximaProva(m, dia(2026, 5, 1))).toBeNull();
  });

  it("proximasProvas junta todas as matérias, da mais próxima para a mais distante", () => {
    const lista = proximasProvas(
      [
        materia("a", { provas: [{ nome: "A1", data: "2026-03-20" }] }),
        materia("b", {
          provas: [
            { nome: "B1", data: "2026-03-05" },
            { nome: "B0", data: "2026-01-01" },
          ],
        }),
      ],
      HOJE,
    );
    expect(lista.map((p) => [p.nome, p.dias, p.materia.id])).toEqual([
      ["B1", 3, "b"],
      ["A1", 18, "a"],
    ]);
  });

  it("fim do semestre só para universitários e prova do concurso só para concurseiros", () => {
    const uni = perfil({ fimSemestre: "2026-07-01", dataProva: "2026-06-01" });
    const legado = perfil({ dataProva: "2026-06-01" });
    const conc = perfil({ modo: "concurseiro", dataProva: "2026-08-01" });
    expect(fimDoSemestre(uni)).toBe("2026-07-01");
    expect(fimDoSemestre(legado)).toBe("2026-06-01");
    expect(fimDoSemestre(conc)).toBeUndefined();
    expect(dataDoConcurso(conc)).toBe("2026-08-01");
    expect(dataDoConcurso(uni)).toBeUndefined();
  });

  it("textoDias", () => {
    expect([0, 1, 5].map(textoDias)).toEqual(["hoje", "amanhã", "em 5 dias"]);
  });
});

describe("formulário de matérias", () => {
  it("materiaParaSalvar apara o nome, descarta provas sem data e o campo legado", () => {
    const m = materiaParaSalvar({
      nome: "  Redes ",
      peso: 3,
      cor: "#000",
      dataProva: "2026-12-20",
      provas: [
        { nome: " P1 ", data: "2026-12-20" },
        { nome: "P2", data: "" },
      ],
    });
    expect(m.nome).toBe("Redes");
    expect(m.provas).toEqual([{ nome: "P1", data: "2026-12-20" }]);
    expect(m.dataProva).toBeUndefined();
  });

  it("materiaParaEdicao migra a data antiga para provas", () => {
    const m = materiaParaEdicao({ nome: "SO", peso: 2, cor: "#000", dataProva: "2027-01-10" });
    expect(m.dataProva).toBeUndefined();
    expect(m.provas?.map((p) => p.data)).toEqual(["2027-01-10"]);
  });

  it("provasFuturas tira as que já passaram e conta os dias", () => {
    const m = {
      nome: "BD",
      peso: 1,
      cor: "#000",
      provas: [
        { nome: "P1", data: "2026-12-01" },
        { nome: "P2", data: "2026-12-20" },
      ],
    };
    const r = provasFuturas(m, dia(2026, 12, 14));
    expect(r.map((p) => [p.nome, p.dias])).toEqual([["P2", 6]]);
  });

  it("contarPorMateria", () => {
    const itens = [
      { dados: { materiaId: "a" } },
      { dados: { materiaId: "b" } },
      { dados: { materiaId: "a" } },
    ];
    expect(contarPorMateria(itens, "a")).toBe(2);
  });
});
