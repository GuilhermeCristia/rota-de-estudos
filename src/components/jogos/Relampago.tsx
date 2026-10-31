"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { embaralhar } from "@/lib/gerador";
import type { Afirmacao } from "@/lib/jogos";
import { BarraJogo, TelaResultado, type ResultadoJogo } from "./comum";

const DURACAO = 60;

/** Multiplicador sobe a cada 3 acertos seguidos (até ×4); errar zera a sequência. */
const multiplicador = (combo: number) => Math.min(4, 1 + Math.floor(combo / 3));

export function Relampago({
  afirmacoes: todas,
  semente,
  recorde,
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  afirmacoes: Afirmacao[];
  semente: number;
  recorde: number;
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const fila = useMemo(() => embaralhar(todas, semente), [todas, semente]);
  const [comecou, setComecou] = useState(false);
  const [restante, setRestante] = useState(DURACAO);
  const [indice, setIndice] = useState(0);
  const [pontos, setPontos] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maiorCombo, setMaiorCombo] = useState(0);
  const [respostas, setRespostas] = useState<{ item: Afirmacao; acertou: boolean }[]>([]);
  const [lampejo, setLampejo] = useState<"certo" | "errado" | null>(null);
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);

  const terminar = useCallback(
    (lista: typeof respostas, pts: number, maior: number, tempo: number) => {
      const r: ResultadoJogo = {
        pontos: pts,
        acertos: lista.filter((x) => x.acertou).length,
        total: lista.length,
        segundos: tempo,
        maiorCombo: maior,
      };
      setResultado(r);
      if (lista.length) aoTerminar(r);
    },
    [aoTerminar]
  );

  useEffect(() => {
    if (!comecou || resultado) return;
    if (restante <= 0) {
      terminar(respostas, pontos, maiorCombo, DURACAO);
      return;
    }
    const t = setTimeout(() => setRestante((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [comecou, restante, resultado, respostas, pontos, maiorCombo, terminar]);

  const responder = useCallback(
    (disseCerto: boolean) => {
      if (!comecou || resultado) return;
      const item = fila[indice];
      const acertou = item.verdadeira === disseCerto;
      const novoCombo = acertou ? combo + 1 : 0;
      const novosPontos = pontos + (acertou ? 10 * multiplicador(combo) : 0);
      const novoMaior = Math.max(maiorCombo, novoCombo);
      const lista = [...respostas, { item, acertou }];
      setCombo(novoCombo);
      setPontos(novosPontos);
      setMaiorCombo(novoMaior);
      setRespostas(lista);
      setLampejo(acertou ? "certo" : "errado");
      setTimeout(() => setLampejo(null), 350);
      if (indice + 1 >= fila.length) terminar(lista, novosPontos, novoMaior, DURACAO - restante);
      else setIndice(indice + 1);
    },
    [comecou, resultado, fila, indice, combo, pontos, maiorCombo, respostas, restante, terminar]
  );

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "c") responder(true);
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "e") responder(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [responder]);

  if (resultado) {
    const erros = respostas.filter((r) => !r.acertou);
    return (
      <TelaResultado titulo="Certo ou Errado relâmpago" resultado={resultado} recordeAnterior={recorde} aoRepetir={aoRepetir} aoSair={aoSair}>
        {erros.length > 0 && (
          <>
            <h3 className="font-bold">Revise o que errou</h3>
            <ul className="mt-2 space-y-2">
              {erros.map(({ item }, i) => (
                <li key={i} className="rounded-xl border-l-4 border-vermelho bg-papel p-3 text-sm">
                  <p>{item.texto}</p>
                  <p className="mt-1 font-semibold text-verde">Resposta: {item.verdadeira ? "Certo" : "Errado"}</p>
                  {item.explicacao && <p className="mt-1 text-tinta-suave">{item.explicacao}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </TelaResultado>
    );
  }

  if (!comecou) {
    return (
      <section className="cartao space-y-4 text-center">
        <BarraJogo titulo="Certo ou Errado relâmpago" placar={[["Afirmações", fila.length]]} aoSair={aoSair} />
        <p className="font-titulo text-5xl font-extrabold">{DURACAO}s</p>
        <p className="mx-auto max-w-md text-tinta-suave">
          Julgue o máximo de afirmações que conseguir. Acertos seguidos multiplicam os pontos (até ×4); errar zera a sequência.
        </p>
        <p className="text-sm text-tinta-suave">
          Teclado: <kbd>←</kbd> ou <kbd>C</kbd> = Certo · <kbd>→</kbd> ou <kbd>E</kbd> = Errado
        </p>
        <button type="button" className="btn-primario px-8 text-lg" onClick={() => setComecou(true)} autoFocus>
          Começar
        </button>
      </section>
    );
  }

  const item = fila[indice];
  return (
    <section className="cartao space-y-5" aria-label="Certo ou Errado relâmpago">
      <BarraJogo
        titulo="Certo ou Errado"
        placar={[
          ["Tempo", `${restante}s`],
          ["Pontos", pontos],
          ["Combo", `×${multiplicador(combo)}`],
        ]}
        aoSair={aoSair}
      />
      <div className="h-2 overflow-hidden rounded-full bg-linha" aria-hidden="true">
        <div className="h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${(restante / DURACAO) * 100}%`, background: "var(--gradiente)" }} />
      </div>
      <p
        aria-live="polite"
        className={`flex min-h-40 items-center justify-center rounded-3xl border-2 p-6 text-center text-lg font-semibold leading-relaxed transition sm:text-xl ${
          lampejo === "certo" ? "border-verde bg-verde-claro" : lampejo === "errado" ? "border-vermelho bg-vermelho-claro" : "border-linha bg-papel"
        }`}
      >
        {item.texto}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-primario min-h-16 text-lg" onClick={() => responder(true)} style={{ background: "var(--verde)" }}>
          ← Certo
        </button>
        <button type="button" className="btn-primario min-h-16 text-lg" onClick={() => responder(false)} style={{ background: "var(--vermelho)" }}>
          Errado →
        </button>
      </div>
      <p className="text-center text-sm text-tinta-suave" aria-live="polite">
        {combo >= 3 ? `${combo} acertos seguidos!` : `Afirmação ${indice + 1} de ${fila.length}`}
      </p>
    </section>
  );
}
