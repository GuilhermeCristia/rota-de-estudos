"use client";

import Link from "next/link";
import { CartaoJogo } from "@/components/jogos/hub/CartaoJogo";
import {
  ExtrasFlashcards,
  NumerosJogos,
  SeletorMaterial,
  UltimasPartidas,
} from "@/components/jogos/hub/PainelJogos";
import { PartidaEmAndamento } from "@/components/jogos/hub/PartidaEmAndamento";
import { useCriarCartoes } from "@/components/jogos/hub/useCriarCartoes";
import { useHubJogos } from "@/components/jogos/hub/useHubJogos";
import { JOGOS, ultimasPartidas } from "@/lib/hubJogos";

export default function JogosPage() {
  const hub = useHubJogos();
  const cartoes = useCriarCartoes(hub.semCartoes, hub.antigos);
  const { jogando } = hub;

  if (jogando) {
    return (
      <PartidaEmAndamento
        jogando={jogando}
        conteudo={hub.conteudo}
        aoTerminar={(r) => hub.salvar(jogando.jogo, r)}
        aoRepetir={hub.repetir}
        aoSair={hub.sair}
      />
    );
  }

  const semMaterial =
    !hub.carregandoMapas && !hub.mapas.length && !hub.questionarios.length && !hub.resumos.length;
  const ultimas = ultimasPartidas(hub.partidas);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Mini games</h1>
        <p className="subtitulo mt-1">
          Jogos feitos com os seus mapas, resumos e questionários. Os acertos contam para o seu
          índice de evolução.
        </p>
      </header>

      {semMaterial ? (
        <div className="cartao space-y-3 text-center">
          <p className="font-titulo text-xl font-bold">Nenhum material ainda</p>
          <p className="subtitulo">
            Gere um mapa mental, um resumo ou um questionário a partir de um PDF, ou crie um mapa do
            zero. Os jogos usam esse conteúdo.
          </p>
          <Link href="/gerar" className="btn-primario">
            Gerar material
          </Link>
        </div>
      ) : (
        <>
          <NumerosJogos partidas={hub.partidas} cartoes={hub.cartoes} />
          <SeletorMaterial
            fonte={hub.fonte}
            setFonte={hub.setFonte}
            mapas={hub.mapas}
            resumos={hub.resumos}
            questionarios={hub.questionarios}
          />

          <ul className="grid gap-4 sm:grid-cols-2">
            {JOGOS.map((j) => (
              <CartaoJogo
                key={j.id}
                jogo={j}
                partidas={hub.partidas}
                recorde={hub.recorde(j.id)}
                disponivel={hub.disponivel[j.id]}
                aoJogar={() => {
                  cartoes.setAviso("");
                  hub.comecar(j.id);
                }}
              >
                {j.id === "flashcards" && (
                  <ExtrasFlashcards
                    antigos={hub.antigos.length}
                    semCartoes={hub.semCartoes.length}
                    criando={cartoes.criando}
                    progresso={cartoes.progresso}
                    iaDisponivel={cartoes.iaDisponivel}
                    criarCartoes={cartoes.criarCartoes}
                  />
                )}
              </CartaoJogo>
            ))}
          </ul>
          <p
            aria-live="polite"
            className={
              cartoes.aviso ? "rounded-xl bg-verde-claro p-3 text-sm text-verde" : "sr-only"
            }
          >
            {cartoes.aviso}
          </p>

          {ultimas.length > 0 && <UltimasPartidas ultimas={ultimas} />}
        </>
      )}
    </div>
  );
}
