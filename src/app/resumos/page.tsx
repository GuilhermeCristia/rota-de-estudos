"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ResumoView } from "@/components/ResumoView";
import { TAMANHOS } from "@/lib/resumo";
import { remover, useColecao } from "@/lib/store";

export default function ResumosPage() {
  const { itens: resumos, carregando } = useColecao("resumo");
  const { itens: materias } = useColecao("materia");
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [materia, setMateria] = useState("");

  // /resumos?id=<id> abre um resumo direto; senão, o mais recente
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) setSelecionado(id);
  }, []);
  useEffect(() => {
    if (!selecionado && resumos.length) setSelecionado(resumos[resumos.length - 1].id);
  }, [resumos, selecionado]);

  const lista = [...resumos].reverse().filter((r) => !materia || r.dados.materiaId === materia);
  const atual = resumos.find((r) => r.id === selecionado);
  const nomeMateria = (id?: string) => materias.find((m) => m.id === id)?.dados.nome;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titulo-pagina">Resumos</h1>
          <p className="subtitulo mt-1">
            Resumos de estudo das suas apostilas, slides e PDFs, prontos para revisar ou salvar em
            PDF.
          </p>
        </div>
        <Link href="/gerar?alvo=resumo" className="btn-primario">
          + Novo resumo
        </Link>
      </header>

      {!carregando && !resumos.length ? (
        <div className="cartao space-y-3 text-center">
          <p className="font-titulo text-xl font-bold">Nenhum resumo ainda</p>
          <p className="subtitulo mx-auto max-w-lg">
            Em <strong>Gerar</strong>, envie um PDF e marque <strong>Resumo</strong> em &quot;O que
            gerar&quot;. Dá para escolher entre curto, médio ou detalhado.
          </p>
          <Link href="/gerar?alvo=resumo" className="btn-primario">
            Gerar um resumo
          </Link>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="space-y-3 lg:sticky lg:top-24">
            {materias.length > 0 && (
              <div>
                <label htmlFor="filtro-materia" className="rotulo">
                  Matéria
                </label>
                <select
                  id="filtro-materia"
                  className="campo"
                  value={materia}
                  onChange={(e) => setMateria(e.target.value)}
                >
                  <option value="">Todas</option>
                  {materias.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.dados.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <ul className="space-y-2" aria-label="Seus resumos">
              {lista.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={selecionado === r.id}
                    onClick={() => setSelecionado(r.id)}
                    className={`w-full rounded-2xl border-2 p-3 text-left transition ${
                      selecionado === r.id
                        ? "border-destaque bg-destaque-claro"
                        : "border-linha bg-superficie hover:border-destaque/50"
                    }`}
                  >
                    <span className="block leading-snug font-bold">{r.dados.titulo}</span>
                    <span className="mt-1 block text-xs text-tinta-suave">
                      {TAMANHOS[r.dados.tamanho].rotulo} · {r.dados.secoes.length} seções
                      {r.dados.origem === "ia" ? " · IA" : ""}
                      {nomeMateria(r.dados.materiaId) ? ` · ${nomeMateria(r.dados.materiaId)}` : ""}
                    </span>
                  </button>
                </li>
              ))}
              {!lista.length && (
                <li className="text-sm text-tinta-suave">Nenhum resumo desta matéria.</li>
              )}
            </ul>
          </aside>

          {atual && (
            <ResumoView
              key={atual.id}
              resumo={atual.dados}
              data={atual.criado_em}
              aoApagar={() => {
                if (confirm(`Apagar o resumo "${atual.dados.titulo}"?`)) {
                  remover("resumo", atual.id);
                  setSelecionado(null);
                }
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
