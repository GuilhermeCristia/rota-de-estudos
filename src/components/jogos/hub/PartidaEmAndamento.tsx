"use client";

import { useEffect } from "react";
import type { ResultadoJogo } from "@/components/jogos/comum";
import { Flashcards } from "@/components/jogos/Flashcards";
import { LigueOsPares } from "@/components/jogos/LigueOsPares";
import { MonteOMapa } from "@/components/jogos/MonteOMapa";
import { Corrida } from "@/components/jogos/pixel/Corrida";
import { Defesa } from "@/components/jogos/pixel/Defesa";
import { Horta } from "@/components/jogos/pixel/Horta";
import { Masmorra } from "@/components/jogos/pixel/Masmorra";
import { Relampago } from "@/components/jogos/Relampago";
import { JOGOS_PIXEL } from "@/lib/hubJogos";
import type { Afirmacao, Montagem, Par, PerguntaJogo } from "@/lib/jogos";
import type { PartidaAtual } from "./useHubJogos";

/** O jogo em andamento; os de pixel art abrem em tela cheia. */
export function PartidaEmAndamento({
  jogando,
  conteudo: { pares, afirmacoes, perguntas, montagem, semente },
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  jogando: PartidaAtual;
  conteudo: {
    pares: Par[];
    afirmacoes: Afirmacao[];
    perguntas: PerguntaJogo[];
    montagem: Montagem | null;
    semente: number;
  };
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const telaCheia = JOGOS_PIXEL.includes(jogando.jogo);
  useEffect(() => {
    if (!telaCheia) return;
    // a página de trás não rola junto com o jogo
    const html = document.documentElement;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = "";
    };
  }, [telaCheia]);

  const comum = { recorde: jogando.recordeAntes, aoTerminar, aoRepetir, aoSair };
  const chave = `${jogando.jogo}-${jogando.rodada}`;
  return (
    <div
      className={
        telaCheia
          ? "tela-jogo-pixel fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-papel p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-4"
          : "mx-auto max-w-4xl"
      }
    >
      <div
        className={
          telaCheia ? "mx-auto flex min-h-full max-w-[1800px] flex-col justify-center" : undefined
        }
      >
        {jogando.jogo === "pares" && (
          <LigueOsPares key={chave} pares={pares} semente={semente} {...comum} />
        )}
        {jogando.jogo === "relampago" && (
          <Relampago key={chave} afirmacoes={afirmacoes} semente={semente} {...comum} />
        )}
        {jogando.jogo === "montar" && montagem && (
          <MonteOMapa key={chave} montagem={montagem} {...comum} />
        )}
        {jogando.jogo === "flashcards" && jogando.sessao && (
          <Flashcards key={chave} cartoes={jogando.sessao} {...comum} />
        )}
        {jogando.jogo === "masmorra" && (
          <Masmorra key={chave} perguntas={perguntas} semente={semente} {...comum} />
        )}
        {jogando.jogo === "corrida" && (
          <Corrida key={chave} afirmacoes={afirmacoes} semente={semente} {...comum} />
        )}
        {jogando.jogo === "defesa" && (
          <Defesa key={chave} pares={pares} semente={semente} {...comum} />
        )}
        {jogando.jogo === "horta" && jogando.sessao && (
          <Horta key={chave} cartoes={jogando.sessao} {...comum} />
        )}
      </div>
    </div>
  );
}
