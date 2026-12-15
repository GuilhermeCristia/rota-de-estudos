"use client";

import { useState, type FormEvent } from "react";
import {
  letra,
  limparQuestaoManual,
  questaoVazia,
  questoesManuaisValidas,
} from "@/lib/questionarios";
import { adicionar } from "@/lib/store";
import type { Questao } from "@/lib/tipos";

/** Formulário para criar um questionário à mão. */
export function CriarManual({
  aoConcluir,
  materias,
}: {
  aoConcluir: () => void;
  materias: { id: string; nome: string }[];
}) {
  const [titulo, setTitulo] = useState("");
  const [materiaId, setMateriaId] = useState("");
  const [questoes, setQuestoes] = useState<Questao[]>([questaoVazia()]);

  const atualizarQ = (i: number, parcial: Partial<Questao>) =>
    setQuestoes((qs) => qs.map((q, j) => (j === i ? { ...q, ...parcial } : q)));

  const validas = questoesManuaisValidas(questoes);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim() || !validas.length) return;
    await adicionar("questionario", {
      titulo: titulo.trim(),
      materiaId: materiaId || undefined,
      origem: "manual",
      questoes: validas.map(limparQuestaoManual),
    });
    aoConcluir();
  }

  return (
    <form onSubmit={salvar} className="cartao space-y-5" aria-labelledby="titulo-criar">
      <h2 id="titulo-criar" className="font-titulo text-xl font-semibold">
        Novo questionário
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="cq-titulo" className="rotulo">
            Título
          </label>
          <input
            id="cq-titulo"
            className="campo"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="cq-materia" className="rotulo">
            Matéria
          </label>
          <select
            id="cq-materia"
            className="campo"
            value={materiaId}
            onChange={(e) => setMateriaId(e.target.value)}
          >
            <option value="">Sem matéria</option>
            {materias.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      {questoes.map((q, i) => (
        <fieldset key={i} className="space-y-3 rounded-xl border border-linha p-4">
          <legend className="px-1 font-bold">Questão {i + 1}</legend>
          <div>
            <label htmlFor={`cq-enun-${i}`} className="rotulo">
              Enunciado
            </label>
            <textarea
              id={`cq-enun-${i}`}
              rows={2}
              className="campo"
              value={q.enunciado}
              onChange={(e) => atualizarQ(i, { enunciado: e.target.value })}
            />
          </div>
          {q.alternativas.map((a, j) => (
            <div key={j} className="flex items-center gap-2">
              <input
                type="radio"
                name={`cq-correta-${i}`}
                className="h-5 w-5"
                checked={q.correta === j}
                onChange={() => atualizarQ(i, { correta: j })}
                aria-label={`Marcar alternativa ${letra(j)} como correta`}
              />
              <label htmlFor={`cq-alt-${i}-${j}`} className="w-6 font-bold">
                {letra(j)})
              </label>
              <input
                id={`cq-alt-${i}-${j}`}
                className="campo"
                value={a}
                onChange={(e) =>
                  atualizarQ(i, {
                    alternativas: q.alternativas.map((x, k) => (k === j ? e.target.value : x)),
                  })
                }
              />
            </div>
          ))}
          <div>
            <label htmlFor={`cq-exp-${i}`} className="rotulo">
              Explicação (opcional)
            </label>
            <input
              id={`cq-exp-${i}`}
              className="campo"
              value={q.explicacao ?? ""}
              onChange={(e) => atualizarQ(i, { explicacao: e.target.value })}
            />
          </div>
          {questoes.length > 1 && (
            <button
              type="button"
              className="btn-perigo min-h-9 text-sm"
              onClick={() => setQuestoes((qs) => qs.filter((_, j) => j !== i))}
            >
              Remover questão {i + 1}
            </button>
          )}
        </fieldset>
      ))}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-secundario"
          onClick={() => setQuestoes((qs) => [...qs, questaoVazia()])}
        >
          + Questão
        </button>
        <button type="submit" className="btn-primario" disabled={!titulo.trim() || !validas.length}>
          Salvar questionário ({validas.length})
        </button>
        <button type="button" className="btn-secundario" onClick={aoConcluir}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
