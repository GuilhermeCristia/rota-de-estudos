"use client";

import type { PerguntaJogo } from "@/lib/jogos";
import { TOTAL_ANDARES, VIDAS } from "@/lib/masmorra";
import { ESQUELETO } from "@/lib/sprites";
import { TelaResultado, type ResultadoJogo } from "../comum";
import { Coracoes, InicioPixel, PlacarPixel, RevisaoErros } from "./comum";
import { TelaBatalha } from "./masmorra/TelaBatalha";
import { TelaMapa } from "./masmorra/TelaMapa";
import { useMasmorra } from "./masmorra/useMasmorra";

/*
 * Masmorra do Saber: exploração por turnos com batalhas de perguntas.
 * Regras puras em src/lib/masmorra.ts; estado em masmorra/useMasmorra.ts;
 * desenho do canvas em masmorra/cena.ts.
 */
export function Masmorra({
  perguntas,
  semente,
  recorde,
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  perguntas: PerguntaJogo[];
  semente: number;
  recorde: number;
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const jogo = useMasmorra(perguntas, semente, aoTerminar);
  const { fase, resultado, batalha } = jogo;

  if (resultado) {
    return (
      <div className="space-y-3">
        <p
          role="status"
          className={`fonte-pixel text-center text-3xl font-bold ${jogo.venceu ? "text-verde" : "text-vermelho"}`}
        >
          {jogo.venceu ? "Você venceu a Prova Viva!" : "A masmorra venceu desta vez…"}
        </p>
        <TelaResultado
          jogo="masmorra"
          titulo="Masmorra do Saber"
          resultado={resultado}
          recordeAnterior={recorde}
          aoRepetir={aoRepetir}
          aoSair={aoSair}
        >
          <RevisaoErros
            itens={jogo.erros.map((p) => ({
              texto: p.enunciado,
              resposta: p.alternativas[p.correta],
              explicacao: p.explicacao,
            }))}
          />
        </TelaResultado>
      </div>
    );
  }

  if (fase === "inicio") {
    return (
      <InicioPixel
        titulo="Masmorra do Saber"
        sprite={ESQUELETO[0]}
        subtitulo={`${TOTAL_ANDARES} andares · ${perguntas.length} perguntas do seu material · por turnos`}
        regras={[
          ["Explore", "Os monstros só andam quando você anda: pense com calma."],
          [
            "Lute estudando",
            "Encostou num monstro? Acertar a pergunta causa dano. Errar custa um coração.",
          ],
          ["Suba", "Limpe a sala para abrir a escada. No fim, enfrente a Prova Viva."],
        ]}
        controles={{
          toque: "Toque na casa para andar até ela, ou use o direcional.",
          teclado: "Setas ou WASD para andar · 1 a 4 para responder",
        }}
        aoComecar={jogo.comecar}
        aoSair={aoSair}
      />
    );
  }

  const placar = (
    <PlacarPixel
      aoSair={aoSair}
      som={jogo.som}
      esquerda={<Coracoes vidas={jogo.vidas} maximo={VIDAS} rotulo="corações" />}
      itens={[
        ["Andar", `${jogo.numeroAndar}/${TOTAL_ANDARES}`],
        ["Pontos", jogo.pontos],
      ]}
    />
  );

  if (fase === "batalha" && batalha) {
    return (
      <TelaBatalha
        batalha={batalha}
        combo={jogo.combo}
        placar={placar}
        quadro={jogo.quadroBatalha}
        responder={jogo.responder}
        continuar={jogo.continuar}
      />
    );
  }

  return (
    <TelaMapa
      placar={placar}
      mensagem={jogo.mensagem}
      quadro={jogo.quadroMapa}
      mover={jogo.mover}
      irAte={jogo.irAte}
      irAteOAlvo={jogo.irAteOAlvo}
    />
  );
}
