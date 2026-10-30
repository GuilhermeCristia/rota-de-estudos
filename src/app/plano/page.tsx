"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { diasAte, gerarCronograma } from "@/lib/plano";
import { adicionar, atualizar, remover, useColecao, usePerfil } from "@/lib/store";
import { CORES, DIAS_SEMANA, type Materia, type Perfil } from "@/lib/tipos";
import { formatarMinutos } from "@/lib/indice";

const PERFIL_PADRAO: Perfil = {
  nome: "",
  modo: "universitario",
  metaHorasSemana: 12,
  diasDisponiveis: [1, 2, 3, 4, 5],
};

export default function PlanoPage() {
  const { perfil, salvar, carregando } = usePerfil();
  const { itens: materias } = useColecao("materia");
  const [form, setForm] = useState<Perfil>(PERFIL_PADRAO);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    if (perfil) setForm({ ...PERFIL_PADRAO, ...perfil });
  }, [perfil]);

  const cronograma = useMemo(() => (perfil ? gerarCronograma(perfil, materias) : null), [perfil, materias]);
  const concurseiro = form.modo === "concurseiro";

  async function salvarPerfil(e: FormEvent) {
    e.preventDefault();
    await salvar(form);
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2500);
  }

  function alternarDia(d: number) {
    setForm((f) => ({
      ...f,
      diasDisponiveis: f.diasDisponiveis.includes(d) ? f.diasDisponiveis.filter((x) => x !== d) : [...f.diasDisponiveis, d].sort(),
    }));
  }

  const restam = diasAte(perfil?.dataProva);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Plano de estudos</h1>
        <p className="subtitulo mt-1">Defina seu perfil e suas matérias; o cronograma da semana é montado automaticamente.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <form onSubmit={salvarPerfil} className="cartao space-y-5" aria-labelledby="titulo-perfil">
          <h2 id="titulo-perfil" className="font-titulo text-xl font-semibold">
            1. Seu perfil
          </h2>

          <fieldset>
            <legend className="rotulo">Você estuda para…</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["universitario", "Faculdade", "Disciplinas e provas do semestre"],
                  ["concurseiro", "Concurso", "Edital, pesos e data da prova"],
                ] as const
              ).map(([valor, rotulo, desc]) => (
                <label
                  key={valor}
                  className={`cursor-pointer rounded-xl border-2 p-3 ${form.modo === valor ? "border-destaque bg-destaque-claro" : "border-linha"}`}
                >
                  <input
                    type="radio"
                    name="modo"
                    value={valor}
                    className="sr-only"
                    checked={form.modo === valor}
                    onChange={() => setForm({ ...form, modo: valor })}
                  />
                  <span className="block font-bold">{rotulo}</span>
                  <span className="block text-sm text-tinta-suave">{desc}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nome" className="rotulo">
                Seu nome
              </label>
              <input id="nome" className="campo" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            </div>
            <div>
              <label htmlFor="objetivo" className="rotulo">
                {concurseiro ? "Concurso / cargo" : "Curso / período"}
              </label>
              <input
                id="objetivo"
                className="campo"
                placeholder={concurseiro ? "Ex.: TCE-MA – Auditor" : "Ex.: Sistemas de Informação – 7º"}
                value={form.objetivo ?? ""}
                onChange={(e) => setForm({ ...form, objetivo: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="meta" className="rotulo">
                Meta de horas por semana
              </label>
              <input
                id="meta"
                type="number"
                min={1}
                max={80}
                className="campo"
                value={form.metaHorasSemana}
                onChange={(e) => setForm({ ...form, metaHorasSemana: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="prova" className="rotulo">
                {concurseiro ? "Data da prova" : "Fim do semestre (opcional)"}
              </label>
              <input
                id="prova"
                type="date"
                className="campo"
                value={form.dataProva ?? ""}
                onChange={(e) => setForm({ ...form, dataProva: e.target.value || undefined })}
              />
            </div>
          </div>

          <fieldset>
            <legend className="rotulo">Dias disponíveis para estudar</legend>
            <div className="flex flex-wrap gap-2">
              {DIAS_SEMANA.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={form.diasDisponiveis.includes(i)}
                  onClick={() => alternarDia(i)}
                  className={form.diasDisponiveis.includes(i) ? "btn-primario min-w-14" : "btn-secundario min-w-14"}
                >
                  {d}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center gap-3">
            <button type="submit" className="btn-primario" disabled={carregando}>
              Salvar perfil
            </button>
            <span role="status" className="text-sm font-semibold text-verde">
              {salvo ? "Perfil salvo!" : ""}
            </span>
          </div>
        </form>

        <SecaoMaterias concurseiro={concurseiro} />
      </div>

      <section className="cartao" aria-labelledby="titulo-cronograma">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="titulo-cronograma" className="font-titulo text-xl font-semibold">
            3. Cronograma da semana
          </h2>
          {restam !== null && restam >= 0 && (
            <p className="etiqueta bg-ambar-claro text-ambar">
              {restam === 0 ? "A prova é hoje!" : `Faltam ${restam} dias para a prova`}
            </p>
          )}
        </div>
        {!perfil ? (
          <p className="subtitulo mt-3">Salve seu perfil para gerar o cronograma.</p>
        ) : !materias.length ? (
          <p className="subtitulo mt-3">Cadastre ao menos uma matéria.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {DIAS_SEMANA.map((nome, d) => {
              const blocos = cronograma?.[d];
              if (!blocos) return null;
              const total = blocos.reduce((t, b) => t + b.minutos, 0);
              return (
                <div key={nome} className="rounded-xl border border-linha p-3">
                  <h3 className="flex items-baseline justify-between font-bold">
                    {nome} <span className="text-xs font-normal text-tinta-suave">{formatarMinutos(total)}</span>
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {blocos.map((b, i) => (
                      <li key={i} className="rounded-lg border-l-4 bg-papel p-2 text-sm" style={{ borderLeftColor: b.cor }}>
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
        )}
      </section>
    </div>
  );
}

function SecaoMaterias({ concurseiro }: { concurseiro: boolean }) {
  const { itens: materias } = useColecao("materia");
  const [nova, setNova] = useState<Materia>({ nome: "", peso: 3, cor: CORES[0] });
  const [editando, setEditando] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!nova.nome.trim()) return;
    if (editando) await atualizar("materia", editando, nova);
    else await adicionar("materia", nova);
    setEditando(null);
    setNova({ nome: "", peso: 3, cor: CORES[(materias.length + 1) % CORES.length] });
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
          <select id="mat-peso" className="campo" value={nova.peso} onChange={(e) => setNova({ ...nova, peso: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((p) => (
              <option key={p} value={p}>
                {p} {p === 1 ? "(baixa)" : p === 5 ? "(alta)" : ""}
              </option>
            ))}
          </select>
        </div>
        {!concurseiro && (
          <div>
            <label htmlFor="mat-prova" className="rotulo">
              Data da próxima prova
            </label>
            <input
              id="mat-prova"
              type="date"
              className="campo"
              value={nova.dataProva ?? ""}
              onChange={(e) => setNova({ ...nova, dataProva: e.target.value || undefined })}
            />
          </div>
        )}
        <fieldset className={concurseiro ? "sm:col-span-2" : ""}>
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
                setNova({ nome: "", peso: 3, cor: CORES[0] });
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
            const dias = diasAte(m.dados.dataProva);
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: m.dados.cor }} aria-hidden="true" />
                <span className="font-semibold">{m.dados.nome}</span>
                <span className="etiqueta bg-destaque-claro text-destaque-forte">peso {m.dados.peso}</span>
                {dias !== null && dias >= 0 && (
                  <span className={`etiqueta ${dias <= 14 ? "bg-ambar-claro text-ambar" : "bg-papel text-tinta-suave"}`}>prova em {dias}d</span>
                )}
                <span className="ml-auto flex gap-1">
                  <button
                    type="button"
                    className="btn-secundario min-h-9 px-3 text-sm"
                    onClick={() => {
                      setEditando(m.id);
                      setNova(m.dados);
                    }}
                  >
                    Editar<span className="sr-only"> {m.dados.nome}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-perigo min-h-9 px-3 text-sm"
                    onClick={() => confirm(`Remover "${m.dados.nome}"?`) && remover("materia", m.id)}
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
