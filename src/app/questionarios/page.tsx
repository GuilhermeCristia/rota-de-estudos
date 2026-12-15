"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { adicionar, remover, useColecao } from "@/lib/store";
import type { Questao, Questionario, Registro, TipoQuestao } from "@/lib/tipos";

const ROTULO_TIPO: Record<TipoQuestao, string> = {
  definicao: "Definição",
  conceito: "Conceito",
  "certo-errado": "Certo ou errado",
  afirmativas: "Afirmativas",
  exceto: "Exceto",
  numerica: "Valores e prazos",
  lacuna: "Lacuna",
  aplicacao: "Aplicação",
};
const ROTULO_NIVEL = { facil: "Fácil", medio: "Médio", dificil: "Difícil" } as const;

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
            const ts = tentativas.filter((t) => t.dados.questionarioId === q.id);
            const ultima = ts[ts.length - 1]?.dados;
            const melhor = ts.reduce(
              (m, t) => Math.max(m, Math.round((t.dados.acertos / t.dados.total) * 100)),
              0,
            );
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
                    · Melhor: <strong>{melhor}%</strong> · {ts.length}{" "}
                    {ts.length === 1 ? "tentativa" : "tentativas"}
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

function Resolver({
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
  const acertos = respostas.filter((r, i) => r === questoes[i].correta).length;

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
    const erradas = questoes
      .map((x, i) => ({ x, i }))
      .filter(({ x, i }) => respostas[i] !== x.correta);
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="cartao text-center">
          <h1 ref={tituloRef} tabIndex={-1} className="titulo-pagina outline-none">
            Resultado: {acertos} de {questoes.length}
          </h1>
          <p
            className={`mt-2 font-titulo text-5xl font-semibold ${pct >= 70 ? "text-verde" : pct >= 50 ? "text-ambar" : "text-vermelho"}`}
          >
            {pct}%
          </p>
          <p className="subtitulo mt-2">
            {pct >= 70
              ? "Ótimo! Continue revisando para fixar."
              : pct >= 50
                ? "Bom caminho — revise os pontos que errou."
                : "Vale reler o material e tentar de novo."}
          </p>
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
                    <span className="font-bold">{String.fromCharCode(65 + i)})</span> {alt}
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
                {escolha === q.correta
                  ? "Correto!"
                  : `Incorreto. Resposta: ${String.fromCharCode(65 + q.correta)})`}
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

function CriarManual({
  aoConcluir,
  materias,
}: {
  aoConcluir: () => void;
  materias: { id: string; nome: string }[];
}) {
  const vazia = (): Questao => ({
    enunciado: "",
    alternativas: ["", "", "", ""],
    correta: 0,
    explicacao: "",
  });
  const [titulo, setTitulo] = useState("");
  const [materiaId, setMateriaId] = useState("");
  const [questoes, setQuestoes] = useState<Questao[]>([vazia()]);

  const atualizarQ = (i: number, parcial: Partial<Questao>) =>
    setQuestoes((qs) => qs.map((q, j) => (j === i ? { ...q, ...parcial } : q)));

  const validas = questoes.filter(
    (q) =>
      q.enunciado.trim() &&
      q.alternativas.filter((a) => a.trim()).length >= 2 &&
      q.alternativas[q.correta]?.trim(),
  );

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim() || !validas.length) return;
    await adicionar("questionario", {
      titulo: titulo.trim(),
      materiaId: materiaId || undefined,
      origem: "manual",
      questoes: validas.map((q) => {
        const alternativas = q.alternativas.filter((a) => a.trim());
        return { ...q, alternativas, correta: alternativas.indexOf(q.alternativas[q.correta]) };
      }),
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
                aria-label={`Marcar alternativa ${String.fromCharCode(65 + j)} como correta`}
              />
              <label htmlFor={`cq-alt-${i}-${j}`} className="w-6 font-bold">
                {String.fromCharCode(65 + j)})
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
          onClick={() => setQuestoes((qs) => [...qs, vazia()])}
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
