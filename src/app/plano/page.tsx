"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { FormPerfil } from "@/components/FormPerfil";
import { removerMateria } from "@/lib/anexos";
import {
  dataCurta,
  dataDoConcurso,
  diasAte,
  fimDoSemestre,
  gerarCronograma,
  provasDaMateria,
  proximasProvas,
  textoDias,
} from "@/lib/plano";
import { adicionar, atualizar, useColecao, usePerfil } from "@/lib/store";
import { CORES, DIAS_SEMANA, type Materia, type Prova } from "@/lib/tipos";
import { formatarMinutos } from "@/lib/indice";

export default function PlanoPage() {
  const { perfil } = usePerfil();
  const { itens: materias } = useColecao("materia");
  const cronograma = useMemo(
    () => (perfil ? gerarCronograma(perfil, materias) : null),
    [perfil, materias],
  );
  const concurseiro = perfil?.modo === "concurseiro";
  const diasConcurso = diasAte(dataDoConcurso(perfil));
  const diasSemestre = diasAte(fimDoSemestre(perfil));
  const provas = useMemo(
    () => (concurseiro ? [] : proximasProvas(materias)),
    [concurseiro, materias],
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Plano de estudos</h1>
        <p className="subtitulo mt-1">
          Defina seu perfil e suas matérias; o cronograma da semana é montado automaticamente.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <FormPerfil titulo="1. Seu perfil" />

        <SecaoMaterias concurseiro={concurseiro} />
      </div>

      {provas.length > 0 && (
        <section className="cartao" aria-labelledby="titulo-provas">
          <h2 id="titulo-provas" className="font-titulo text-xl font-semibold">
            Próximas provas
          </h2>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {provas.slice(0, 9).map((p) => (
              <li
                key={`${p.materia.id}-${p.data}-${p.nome}`}
                className={`flex items-center gap-3 rounded-2xl border p-3 ${p.dias <= 14 ? "border-ambar/40 bg-ambar-claro" : "border-linha"}`}
              >
                <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-superficie py-1 leading-tight">
                  <span className="font-titulo text-lg font-bold">
                    {dataCurta(p.data, { day: "2-digit" })}
                  </span>
                  <span className="text-xs text-tinta-suave uppercase">
                    {dataCurta(p.data, { month: "short" }).replace(".", "")}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: p.materia.dados.cor }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{p.materia.dados.nome}</span>
                  </span>
                  <span
                    className={`block text-sm ${p.dias <= 14 ? "font-semibold text-ambar" : "text-tinta-suave"}`}
                  >
                    {p.nome || "Prova"} · {textoDias(p.dias)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {provas.length > 9 && (
            <p className="mt-3 text-sm text-tinta-suave">
              e mais {provas.length - 9} provas depois.
            </p>
          )}
        </section>
      )}

      <section className="cartao" aria-labelledby="titulo-cronograma">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="titulo-cronograma" className="font-titulo text-xl font-semibold">
            3. Cronograma da semana
          </h2>
          <div className="flex flex-wrap gap-2">
            {concurseiro && diasConcurso !== null && diasConcurso >= 0 && (
              <p className="etiqueta bg-ambar-claro text-ambar">
                {diasConcurso === 0
                  ? "A prova é hoje!"
                  : `Faltam ${diasConcurso} dias para a prova`}
              </p>
            )}
            {!concurseiro && provas[0] && (
              <p className="etiqueta bg-ambar-claro text-ambar">
                Próxima prova: {provas[0].materia.dados.nome} ({provas[0].nome || "Prova"}){" "}
                {textoDias(provas[0].dias)}
              </p>
            )}
            {!concurseiro && diasSemestre !== null && diasSemestre >= 0 && (
              <p className="etiqueta bg-destaque-claro text-destaque-forte">
                {diasSemestre === 0
                  ? "O semestre termina hoje"
                  : `Semestre termina em ${diasSemestre} dias`}
              </p>
            )}
          </div>
        </div>
        {!perfil ? (
          <p className="subtitulo mt-3">Salve seu perfil para gerar o cronograma.</p>
        ) : !materias.length ? (
          <p className="subtitulo mt-3">Cadastre ao menos uma matéria.</p>
        ) : (
          <>
            {!concurseiro && (
              <p className="subtitulo mt-1 text-sm">
                Disciplinas com prova nos próximos 14 dias ganham o dobro de tempo.
              </p>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {DIAS_SEMANA.map((nome, d) => {
                const blocos = cronograma?.[d];
                if (!blocos) return null;
                const total = blocos.reduce((t, b) => t + b.minutos, 0);
                return (
                  <div key={nome} className="rounded-xl border border-linha p-3">
                    <h3 className="flex items-baseline justify-between font-bold">
                      {nome}{" "}
                      <span className="text-xs font-normal text-tinta-suave">
                        {formatarMinutos(total)}
                      </span>
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {blocos.map((b, i) => (
                        <li
                          key={i}
                          className="rounded-lg border-l-4 bg-papel p-2 text-sm"
                          style={{ borderLeftColor: b.cor }}
                        >
                          <span className="block font-semibold">{b.nome}</span>
                          <span className="text-tinta-suave">
                            {b.minutos} min · {b.tipo}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

const MATERIA_VAZIA: Materia = { nome: "", peso: 3, cor: CORES[0], provas: [] };

function contar(itens: { dados: { materiaId: string } }[], materiaId: string) {
  return itens.filter((x) => x.dados.materiaId === materiaId).length;
}

function SecaoMaterias({ concurseiro }: { concurseiro: boolean }) {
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
    // provas sem data são descartadas; dataProva (formato antigo) já foi migrada para `provas` ao editar
    const dados: Materia = {
      ...nova,
      nome: nova.nome.trim(),
      provas: provas.filter((p) => p.data).map((p) => ({ nome: p.nome.trim(), data: p.data })),
      dataProva: undefined,
    };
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
            const futuras = provasDaMateria(m.dados)
              .map((p) => ({ ...p, dias: diasAte(p.data)! }))
              .filter((p) => p.dias >= 0);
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
                  {contar(anexos, m.id)} {contar(anexos, m.id) === 1 ? "PDF" : "PDFs"} ·{" "}
                  {contar(anotacoes, m.id)}{" "}
                  {contar(anotacoes, m.id) === 1 ? "anotação" : "anotações"}
                </Link>
                <span className="ml-auto flex gap-1">
                  <button
                    type="button"
                    className="btn-secundario min-h-9 px-3 text-sm"
                    onClick={() => {
                      setEditando(m.id);
                      setNova({
                        ...m.dados,
                        provas: provasDaMateria(m.dados),
                        dataProva: undefined,
                      });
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
