"use client";

import Link from "next/link";
import { useState } from "react";
import { CriarManual } from "@/components/questionarios/CriarManual";
import { Resolver } from "@/components/questionarios/Resolver";
import { historico } from "@/lib/questionarios";
import { remover, useColecao } from "@/lib/store";
import type { Questionario, Registro } from "@/lib/tipos";

export default function QuestionariosPage() {
  const { itens: questionarios } = useColecao("questionario");
  const { itens: tentativas } = useColecao("tentativa");
  const { itens: materias } = useColecao("materia");
  const [ativo, setAtivo] = useState<Registro<Questionario> | null>(null);
  const [criando, setCriando] = useState(false);

  if (ativo) return <Resolver questionario={ativo} aoSair={() => setAtivo(null)} />;

  const nomeMateria = (id?: string) => materias.find((m) => m.id === id)?.dados.nome;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titulo-pagina">Questionários</h1>
          <p className="subtitulo mt-1">Gerados a partir dos seus PDFs ou criados por você.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/gerar?alvo=questoes" className="btn-primario">
            Gerar de um PDF
          </Link>
          <button
            type="button"
            className="btn-secundario"
            onClick={() => setCriando((c) => !c)}
            aria-expanded={criando}
          >
            Criar manualmente
          </button>
        </div>
      </header>

      {criando && (
        <CriarManual
          aoConcluir={() => setCriando(false)}
          materias={materias.map((m) => ({ id: m.id, nome: m.dados.nome }))}
        />
      )}

      {!questionarios.length ? (
        <div className="cartao">
          <p className="subtitulo">
            Nenhum questionário ainda. Envie um PDF em “Mapas mentais” para gerar o primeiro.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...questionarios].reverse().map((q) => {
            const { total, ultima, melhor } = historico(tentativas, q.id);
            return (
              <li key={q.id} className="cartao flex flex-col gap-3">
                <div>
                  <h2 className="text-lg font-bold">{q.dados.titulo}</h2>
                  <p className="text-sm text-tinta-suave">
                    {q.dados.questoes.length} questões
                    {nomeMateria(q.dados.materiaId) ? ` · ${nomeMateria(q.dados.materiaId)}` : ""}
                    {q.dados.origem === "ia"
                      ? " · IA"
                      : q.dados.origem === "manual"
                        ? " · manual"
                        : ""}
                  </p>
                </div>
                {ultima ? (
                  <p className="text-sm">
                    Última:{" "}
                    <strong>
                      {ultima.acertos}/{ultima.total}
                    </strong>{" "}
                    · Melhor: <strong>{melhor}%</strong> · {total}{" "}
                    {total === 1 ? "tentativa" : "tentativas"}
                  </p>
                ) : (
                  <p className="text-sm text-tinta-suave">Ainda não respondido</p>
                )}
                <div className="mt-auto flex gap-2">
                  <button type="button" className="btn-primario flex-1" onClick={() => setAtivo(q)}>
                    {ultima ? "Refazer" : "Responder"}
                    <span className="sr-only"> {q.dados.titulo}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-perigo"
                    onClick={() =>
                      confirm(`Apagar o questionário "${q.dados.titulo}"?`) &&
                      remover("questionario", q.id)
                    }
                  >
                    Apagar<span className="sr-only"> {q.dados.titulo}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
