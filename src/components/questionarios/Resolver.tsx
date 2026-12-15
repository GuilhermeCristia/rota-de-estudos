"use client";

import { useRef, useState } from "react";
import {
  avaliarResultado,
  contarAcertos,
  letra,
  ROTULO_NIVEL,
  ROTULO_TIPO,
} from "@/lib/questionarios";
import { adicionar } from "@/lib/store";
import type { Questionario, Registro } from "@/lib/tipos";

/** Responde um questionário questão a questão e mostra o resultado com a revisão dos erros. */
export function Resolver({
  questionario,
  aoSair,
}: {
  questionario: Registro<Questionario>;
  aoSair: () => void;
}) {
  const questoes = questionario.dados.questoes;
  const [indice, setIndice] = useState(0);
  const [respostas, setRespostas] = useState<(number | null)[]>(() => questoes.map(() => null));
  const [confirmada, setConfirmada] = useState(false);
  const [fim, setFim] = useState(false);
  const tituloRef = useRef<HTMLHeadingElement>(null);

  const q = questoes[indice];
  const escolha = respostas[indice];
  const acertos = contarAcertos(questoes, respostas);

  function focarTitulo() {
    setTimeout(() => tituloRef.current?.focus(), 0);
  }

  async function proxima() {
    if (indice < questoes.length - 1) {
      setIndice(indice + 1);
      setConfirmada(false);
      focarTitulo();
    } else {
      await adicionar("tentativa", {
        questionarioId: questionario.id,
        materiaId: questionario.dados.materiaId,
        acertos,
        total: questoes.length,
        data: new Date().toISOString(),
      });
      setFim(true);
      focarTitulo();
    }
  }

  if (fim) {
    const pct = Math.round((acertos / questoes.length) * 100);
    const avaliacao = avaliarResultado(pct);
    const erradas = questoes
      .map((x, i) => ({ x, i }))
      .filter(({ x, i }) => respostas[i] !== x.correta);
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="cartao text-center">
          <h1 ref={tituloRef} tabIndex={-1} className="titulo-pagina outline-none">
            Resultado: {acertos} de {questoes.length}
          </h1>
          <p className={`mt-2 font-titulo text-5xl font-semibold ${avaliacao.cor}`}>{pct}%</p>
          <p className="subtitulo mt-2">{avaliacao.mensagem}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" className="btn-primario" onClick={aoSair}>
              Voltar aos questionários
            </button>
          </div>
        </div>
        {erradas.length > 0 && (
          <section className="cartao" aria-labelledby="titulo-revisao">
            <h2 id="titulo-revisao" className="font-titulo text-xl font-semibold">
              Revise o que errou
            </h2>
            <ol className="mt-3 space-y-4">
              {erradas.map(({ x, i }) => (
                <li key={i} className="border-l-4 border-vermelho pl-3">
                  <p className="font-semibold whitespace-pre-line">
                    {i + 1}. {x.enunciado}
                  </p>
                  <p className="text-sm">
                    Sua resposta: {respostas[i] !== null ? x.alternativas[respostas[i]!] : "—"}
                  </p>
                  <p className="text-sm font-semibold text-verde">
                    Correta: {x.alternativas[x.correta]}
                  </p>
                  {x.explicacao && <p className="text-sm text-tinta-suave">{x.explicacao}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn-secundario min-h-9 text-sm" onClick={aoSair}>
          ← Sair
        </button>
        <p className="text-sm font-semibold text-tinta-suave">
          Questão {indice + 1} de {questoes.length}
        </p>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-linha"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={questoes.length}
        aria-valuenow={indice + 1}
        aria-label="Progresso"
      >
        <div
          className="h-full bg-destaque transition-all"
          style={{ width: `${((indice + 1) / questoes.length) * 100}%` }}
        />
      </div>

      <form
        className="cartao space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!confirmada) setConfirmada(true);
          else proxima();
        }}
      >
        <fieldset>
          <legend>
            {(q.tipo || q.nivel) && (
              <p className="mb-2 flex flex-wrap gap-1.5">
                {q.tipo && (
                  <span className="etiqueta bg-destaque-claro text-destaque-forte">
                    {ROTULO_TIPO[q.tipo]}
                  </span>
                )}
                {q.nivel && (
                  <span className="etiqueta bg-papel text-tinta-suave">
                    {ROTULO_NIVEL[q.nivel]}
                  </span>
                )}
              </p>
            )}
            <h1
              ref={tituloRef}
              tabIndex={-1}
              className="text-lg font-bold whitespace-pre-line outline-none sm:text-xl"
            >
              {q.enunciado}
            </h1>
          </legend>
          <div className="mt-4 space-y-2">
            {q.alternativas.map((alt, i) => {
              const certa = confirmada && i === q.correta;
              const errada = confirmada && i === escolha && i !== q.correta;
              return (
                <label
                  key={i}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 ${
                    certa
                      ? "border-verde bg-verde-claro"
                      : errada
                        ? "border-vermelho bg-vermelho-claro"
                        : escolha === i
                          ? "border-destaque bg-destaque-claro"
                          : "border-linha"
                  }`}
                >
                  <input
                    type="radio"
                    name={`q-${indice}`}
                    className="mt-1 h-5 w-5"
                    checked={escolha === i}
                    disabled={confirmada}
                    onChange={() => setRespostas((r) => r.map((v, j) => (j === indice ? i : v)))}
                  />
                  <span>
                    <span className="font-bold">{letra(i)})</span> {alt}
                    {certa && <span className="sr-only"> (alternativa correta)</span>}
                    {errada && <span className="sr-only"> (sua resposta, incorreta)</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div aria-live="assertive">
          {confirmada && (
            <div
              className={`rounded-xl p-3 ${escolha === q.correta ? "bg-verde-claro" : "bg-vermelho-claro"}`}
            >
              <p className={`font-bold ${escolha === q.correta ? "text-verde" : "text-vermelho"}`}>
                {escolha === q.correta ? "Correto!" : `Incorreto. Resposta: ${letra(q.correta)})`}
              </p>
              {q.explicacao && <p className="mt-1 text-sm">{q.explicacao}</p>}
            </div>
          )}
        </div>

        <button type="submit" className="btn-primario w-full" disabled={escolha === null}>
          {!confirmada
            ? "Confirmar resposta"
            : indice < questoes.length - 1
              ? "Próxima questão"
              : "Ver resultado"}
        </button>
      </form>
    </div>
  );
}
