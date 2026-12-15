"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { removerMateria } from "@/lib/anexos";
import {
  contarPorMateria,
  dataCurta,
  materiaParaEdicao,
  materiaParaSalvar,
  provasFuturas,
} from "@/lib/plano";
import { adicionar, atualizar, useColecao } from "@/lib/store";
import { CORES, type Materia, type Prova } from "@/lib/tipos";

const MATERIA_VAZIA: Materia = { nome: "", peso: 3, cor: CORES[0], provas: [] };

export function SecaoMaterias({ concurseiro }: { concurseiro: boolean }) {
  const { itens: materias } = useColecao("materia");
  const { itens: anexos } = useColecao("anexo");
  const { itens: anotacoes } = useColecao("anotacao");
  const [nova, setNova] = useState<Materia>(MATERIA_VAZIA);
  const [editando, setEditando] = useState<string | null>(null);
  const provas = nova.provas ?? [];

  function mudarProva(i: number, p: Partial<Prova>) {
    setNova({ ...nova, provas: provas.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!nova.nome.trim()) return;
    const dados = materiaParaSalvar(nova);
    if (editando) await atualizar("materia", editando, dados);
    else await adicionar("materia", dados);
    setEditando(null);
    setNova({ ...MATERIA_VAZIA, cor: CORES[(materias.length + 1) % CORES.length] });
  }

  return (
    <section className="cartao space-y-4" aria-labelledby="titulo-materias">
      <h2 id="titulo-materias" className="font-titulo text-xl font-semibold">
        2. {concurseiro ? "Matérias do edital" : "Disciplinas do semestre"}
      </h2>

      <form onSubmit={enviar} className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor="mat-nome" className="rotulo">
            Nome
          </label>
          <input
            id="mat-nome"
            className="campo"
            placeholder={concurseiro ? "Ex.: Direito Administrativo" : "Ex.: Banco de Dados II"}
            value={nova.nome}
            onChange={(e) => setNova({ ...nova, nome: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="mat-peso" className="rotulo">
            {concurseiro ? "Peso no edital" : "Prioridade"}
          </label>
          <select
            id="mat-peso"
            className="campo"
            value={nova.peso}
            onChange={(e) => setNova({ ...nova, peso: Number(e.target.value) })}
          >
            {[1, 2, 3, 4, 5].map((p) => (
              <option key={p} value={p}>
                {p} {p === 1 ? "(baixa)" : p === 5 ? "(alta)" : ""}
              </option>
            ))}
          </select>
        </div>

        {!concurseiro && (
          <fieldset className="sm:col-span-2">
            <legend className="rotulo">Provas e avaliações</legend>
            {provas.length > 0 && (
              <ul className="mb-2 space-y-2">
                {provas.map((p, i) => (
                  <li
                    key={i}
                    className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_auto] gap-2"
                  >
                    <input
                      className="campo"
                      aria-label={`Nome da avaliação ${i + 1}`}
                      placeholder="P1, Trabalho…"
                      value={p.nome}
                      onChange={(e) => mudarProva(i, { nome: e.target.value })}
                    />
                    <input
                      type="date"
                      className="campo"
                      aria-label={`Data da avaliação ${i + 1}`}
                      value={p.data}
                      onChange={(e) => mudarProva(i, { data: e.target.value })}
                    />
                    <button
                      type="button"
                      className="btn-perigo min-h-11 px-3"
                      onClick={() => setNova({ ...nova, provas: provas.filter((_, j) => j !== i) })}
                    >
                      <span aria-hidden="true">✕</span>
                      <span className="sr-only">Remover avaliação {i + 1}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="btn-secundario min-h-10 text-sm"
              onClick={() =>
                setNova({
                  ...nova,
                  provas: [...provas, { nome: `P${provas.length + 1}`, data: "" }],
                })
              }
            >
              + Adicionar prova
            </button>
          </fieldset>
        )}

        <fieldset className="sm:col-span-2">
          <legend className="rotulo">Cor</legend>
          <div className="flex flex-wrap gap-2">
            {CORES.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor ${i + 1}`}
                aria-pressed={nova.cor === c}
                onClick={() => setNova({ ...nova, cor: c })}
                className={`h-9 w-9 rounded-full border-2 ${nova.cor === c ? "border-tinta ring-2 ring-offset-2" : "border-transparent"}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" className="btn-primario" disabled={!nova.nome.trim()}>
            {editando ? "Salvar alterações" : "Adicionar"}
          </button>
          {editando && (
            <button
              type="button"
              className="btn-secundario"
              onClick={() => {
                setEditando(null);
                setNova(MATERIA_VAZIA);
              }}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      {materias.length > 0 && (
        <ul className="divide-y divide-linha">
          {materias.map((m) => {
            const futuras = provasFuturas(m.dados);
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-2 py-3">
                <span
                  className="h-4 w-4 shrink-0 rounded-full"
                  style={{ background: m.dados.cor }}
                  aria-hidden="true"
                />
                <Link
                  href={`/disciplinas/${m.id}`}
                  className="mr-1 font-semibold underline-offset-4 hover:text-destaque hover:underline"
                >
                  {m.dados.nome}
                </Link>
                <span className="etiqueta bg-destaque-claro text-destaque-forte">
                  peso {m.dados.peso}
                </span>
                {!concurseiro &&
                  futuras.slice(0, 3).map((p) => (
                    <span
                      key={p.data + p.nome}
                      className={`etiqueta ${p.dias <= 14 ? "bg-ambar-claro text-ambar" : "bg-papel text-tinta-suave"}`}
                    >
                      {p.nome || "Prova"} · {dataCurta(p.data)}
                    </span>
                  ))}
                {!concurseiro && futuras.length > 3 && (
                  <span className="etiqueta bg-papel text-tinta-suave">+{futuras.length - 3}</span>
                )}
                <Link
                  href={`/disciplinas/${m.id}`}
                  className="etiqueta bg-papel text-tinta-suave hover:text-destaque"
                >
                  {contarPorMateria(anexos, m.id)}{" "}
                  {contarPorMateria(anexos, m.id) === 1 ? "PDF" : "PDFs"} ·{" "}
                  {contarPorMateria(anotacoes, m.id)}{" "}
                  {contarPorMateria(anotacoes, m.id) === 1 ? "anotação" : "anotações"}
                </Link>
                <span className="ml-auto flex gap-1">
                  <button
                    type="button"
                    className="btn-secundario min-h-9 px-3 text-sm"
                    onClick={() => {
                      setEditando(m.id);
                      setNova(materiaParaEdicao(m.dados));
                    }}
                  >
                    Editar<span className="sr-only"> {m.dados.nome}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-perigo min-h-9 px-3 text-sm"
                    onClick={() =>
                      confirm(
                        `Remover "${m.dados.nome}"? Os PDFs e anotações desta disciplina também serão apagados.`,
                      ) && removerMateria(m.id)
                    }
                  >
                    Remover<span className="sr-only"> {m.dados.nome}</span>
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
