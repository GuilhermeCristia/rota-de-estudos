"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { embaralhar } from "@/lib/sorteio";
import type { Afirmacao } from "@/lib/jogos";
import {
  atualizarParticulas,
  contrasteAlto,
  desenhar,
  explosao,
  flutuar,
  reduzMovimento,
  type Particula,
} from "@/lib/pixel";
import { HEROI_LADO, MOEDA, VISTO, XIS } from "@/lib/sprites";
import { TelaResultado, type ResultadoJogo } from "../comum";
import { Coracoes, InicioPixel, PlacarPixel, RevisaoErros, TelaPixel, useSom } from "./comum";

const L = 168;
const A = 112;
const HEROI_X = 26;
const LINHA_CERTO = 24; // topo do sprite em cada pista
const LINHA_MEIO = 52;
const LINHA_ERRADO = 80;
const VIDAS = 3;
const MAX_AFIRMACOES = 20;

/** Tempo para ler e decidir: cresce com o texto e encurta aos poucos ao longo da corrida. */
function tempoDeLeitura(texto: string, indice: number) {
  const base = Math.min(13, Math.max(4.5, 2.5 + texto.length * 0.055));
  return Math.max(base * 0.65, base * (1 - indice * 0.02));
}

function desenharPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cor: string,
  certo: boolean,
) {
  const px = Math.round(x);
  ctx.fillStyle = "#1a1c2c";
  ctx.fillRect(px - 1, y - 1, 18, 30);
  ctx.fillStyle = cor;
  ctx.fillRect(px, y, 16, 28);
  ctx.fillStyle = "#1a1c2c";
  ctx.fillRect(px + 3, y + 3, 10, 22);
  desenhar(ctx, certo ? VISTO : XIS, px + 4, y + 10);
}

export function Corrida({
  afirmacoes,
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
  const [fila] = useState(() => embaralhar(afirmacoes, semente).slice(0, MAX_AFIRMACOES));
  const [fase, setFase] = useState<"inicio" | "jogo">("inicio");
  const [calmo, setCalmo] = useState(false);
  const [indice, setIndice] = useState(0);
  const [vidas, setVidas] = useState(VIDAS);
  const [pontos, setPontos] = useState(0);
  const [combo, setCombo] = useState(0);
  const [escolha, setEscolha] = useState<boolean | null>(null);
  const [pausado, setPausado] = useState(false);
  const [aviso, setAviso] = useState<{ acertou: boolean; item: Afirmacao } | null>(null);
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const [erros, setErros] = useState<Afirmacao[]>([]);
  const som = useSom();

  const g = useRef({
    portalX: L + 20,
    cenario: 0,
    y: LINHA_MEIO,
    particulas: [] as Particula[],
    acertos: 0,
    total: 0,
    maiorCombo: 0,
    inicio: 0,
    tropeco: 0,
    decorrido: 0,
    moedas: [] as { x: number; y: number }[],
  });
  const estado = useRef({ fase, calmo, indice, vidas, pontos, combo, escolha, pausado, aviso });
  estado.current = { fase, calmo, indice, vidas, pontos, combo, escolha, pausado, aviso };
  const item = fila[indice];

  const terminar = useCallback(
    (pts: number) => {
      const j = g.current;
      const r: ResultadoJogo = {
        pontos: pts,
        acertos: j.acertos,
        total: j.total,
        segundos: Math.round((performance.now() - j.inicio) / 1000),
        maiorCombo: j.maiorCombo,
      };
      setResultado(r);
      if (j.total) aoTerminar(r);
    },
    [aoTerminar],
  );

  const avancar = useCallback(
    (vidasAgora: number, pts: number) => {
      const proximo = estado.current.indice + 1;
      if (vidasAgora <= 0 || proximo >= fila.length) {
        som.tocar(vidasAgora > 0 ? "vitoria" : "derrota");
        terminar(pts);
        return;
      }
      g.current.portalX = L + 20;
      g.current.decorrido = 0;
      setIndice(proximo);
      setEscolha(null);
      setAviso(null);
    },
    [fila.length, som, terminar],
  );

  /** O herói atravessou o portal da pista em que estava (ou passou sem decidir). */
  const cruzar = useCallback(
    (disse: boolean | null) => {
      const j = g.current;
      const s = estado.current;
      const atual = fila[s.indice];
      const acertou = disse === atual.verdadeira;
      j.total++;
      j.portalX = L + 20; // já na hora: o próximo quadro pode vir antes de o React atualizar
      let v = s.vidas;
      let pts = s.pontos;
      if (acertou) {
        const c = s.combo + 1;
        const rapidez = Math.max(0, 1 - j.decorrido / tempoDeLeitura(atual.texto, s.indice));
        const ganho = (10 + Math.round(rapidez * 10)) * Math.min(3, 1 + Math.floor(c / 3));
        pts += ganho;
        j.acertos++;
        j.maiorCombo = Math.max(j.maiorCombo, c);
        setCombo(c);
        setPontos(pts);
        flutuar(j.particulas, HEROI_X + 8, j.y - 4, `+${ganho}`);
        explosao(j.particulas, HEROI_X + 20, j.y + 8, ["#ffcd75", "#a7f070", "#f4f4f4"]);
        som.tocar("acerto");
      } else {
        v--;
        setCombo(0);
        setVidas(v);
        setErros((l) => [...l, atual]);
        j.tropeco = 0.5;
        flutuar(j.particulas, HEROI_X + 8, j.y - 4, "-1", "#ffa3a3");
        explosao(j.particulas, HEROI_X + 8, j.y + 8, ["#b13e53", "#ef7d57"]);
        som.tocar("erro");
      }
      // sem pressa: dá para ler a explicação antes de seguir
      if (s.calmo && (!acertou || atual.explicacao) && v > 0) {
        setAviso({ acertou, item: atual });
        return;
      }
      avancar(v, pts);
    },
    [avancar, fila, som],
  );

  const decidir = useCallback(
    (disse: boolean) => {
      const s = estado.current;
      if (s.fase !== "jogo" || s.pausado || s.aviso) return;
      setEscolha(disse);
      // sem pressa e sem animação: atravessa na hora
      if (s.calmo && reduzMovimento()) {
        g.current.y = LINHA_MEIO;
        cruzar(disse);
      }
    },
    [cruzar],
  );

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "w", "c"].includes(k)) {
        e.preventDefault();
        decidir(true);
      } else if (["arrowdown", "s", "e"].includes(k)) {
        e.preventDefault();
        decidir(false);
      } else if (k === "p" && estado.current.fase === "jogo" && !estado.current.calmo) {
        setPausado((x) => !x);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [decidir]);

  const quadro = (ctx: CanvasRenderingContext2D, dt: number, t: number) => {
    const j = g.current;
    const s = estado.current;
    const alto = contrasteAlto();
    const parado = s.calmo && reduzMovimento(); // quem desmarcou "sem pressa" escolheu ver a corrida andar
    const atual = fila[s.indice];
    const congelado = s.pausado || !!s.aviso || !atual;

    // o portal chega no tempo de leitura; decidiu, o herói dispara até ele
    const distancia = L + 20 - (HEROI_X + 14);
    let velocidade = congelado ? 0 : distancia / tempoDeLeitura(atual.texto, s.indice);
    if (s.escolha !== null) velocidade = Math.max(velocidade * 2.5, 160);
    const paradaCalma = HEROI_X + 70;
    if (s.calmo && s.escolha === null && j.portalX <= paradaCalma) velocidade = 0;
    if (congelado) velocidade = 0;
    if (parado) velocidade = 0;
    if (!congelado) j.decorrido += dt;
    j.portalX -= velocidade * dt;
    if (parado) j.portalX = paradaCalma;
    j.cenario += (velocidade || (s.calmo || congelado ? 0 : 20)) * dt;
    j.tropeco = Math.max(0, j.tropeco - dt);

    const alvoY =
      s.escolha === true ? LINHA_CERTO : s.escolha === false ? LINHA_ERRADO : LINHA_MEIO;
    j.y += (alvoY - j.y) * (parado ? 1 : Math.min(1, dt * 14));

    // céu e morros
    ctx.fillStyle = alto ? "#ffffff" : "#29366f";
    ctx.fillRect(0, 0, L, A);
    if (!alto) {
      ctx.fillStyle = "#3b5dc9";
      for (let i = 0; i < 8; i++) {
        const x = ((((i * 47 - j.cenario * 0.1) % (L + 20)) + L + 20) % (L + 20)) - 10;
        ctx.fillRect(Math.round(x), 4 + (i % 3) * 3, 14 + (i % 2) * 6, 2);
      }
    }
    // pistas
    const pista = (y: number, cor: string) => {
      ctx.fillStyle = alto ? "#ffffff" : cor;
      ctx.fillRect(0, y, L, 24);
      ctx.fillStyle = alto ? "#000000" : "#1a1c2c";
      ctx.fillRect(0, y - 1, L, 1);
      ctx.fillRect(0, y + 24, L, 1);
      ctx.fillStyle = alto ? "#000000" : "rgba(244,244,244,0.25)";
      const faixa = 24;
      const d = j.cenario % faixa;
      for (let x = -d; x < L; x += faixa) ctx.fillRect(Math.round(x), y + 12, 10, 1);
    };
    pista(20, "#1d6b4a");
    pista(76, "#8d2c3f");
    // o meio é a estrada de onde se escolhe
    ctx.fillStyle = alto ? "#ffffff" : "#333c57";
    ctx.fillRect(0, 45, L, 30);

    if (atual) {
      desenharPortal(ctx, j.portalX, 18, "#a7f070", true);
      desenharPortal(ctx, j.portalX, 74, "#ef7d57", false);
      // moedinhas guiam o olho até os portais
      const m = MOEDA[parado ? 0 : Math.floor(t * 6) % 2];
      if (j.portalX > HEROI_X + 60 && !alto) {
        desenhar(ctx, m, j.portalX - 28, 28);
        desenhar(ctx, m, j.portalX - 28, 84);
      }
    }
    const quadroHeroi =
      congelado || (s.calmo && velocidade === 0) || parado ? 0 : Math.floor(t * 10) % 2;
    const piscando = j.tropeco > 0 && Math.floor(j.tropeco * 16) % 2 === 0;
    desenhar(ctx, HEROI_LADO[quadroHeroi], HEROI_X, j.y, { branco: piscando });
    atualizarParticulas(ctx, j.particulas, dt);

    // atravessou?
    if (!congelado && s.fase === "jogo" && j.portalX <= HEROI_X + 14) cruzar(s.escolha);
  };

  if (resultado) {
    return (
      <TelaResultado
        jogo="corrida"
        titulo="Corrida das Certas"
        resultado={resultado}
        recordeAnterior={recorde}
        aoRepetir={aoRepetir}
        aoSair={aoSair}
      >
        <RevisaoErros
          itens={erros.map((e) => ({
            texto: e.texto,
            resposta: e.verdadeira ? "Certo" : "Errado",
            explicacao: e.explicacao,
          }))}
        />
      </TelaResultado>
    );
  }

  if (fase === "inicio") {
    return (
      <InicioPixel
        titulo="Corrida das Certas"
        sprite={HEROI_LADO[0]}
        subtitulo={`${fila.length} afirmações · portais verdes em cima, vermelhos embaixo`}
        regras={[
          ["Leia", "Cada afirmação traz dois portais. Textos longos dão mais tempo."],
          [
            "Escolha",
            "Suba para o portal Certo ou desça para o Errado. Quanto antes, mais pontos.",
          ],
          ["Sobreviva", "Errar ou não decidir custa um coração. Você tem 3."],
        ]}
        controles={{
          toque: "Toque em Certo/Errado ou na metade de cima/baixo da pista.",
          teclado: "↑ ou C = Certo · ↓ ou E = Errado · P = pausa",
        }}
        comCalma
        aoComecar={(c) => {
          setCalmo(c);
          g.current.inicio = performance.now();
          setFase("jogo");
        }}
        aoSair={aoSair}
      />
    );
  }

  return (
    <section className="painel-pixel space-y-3 p-3 sm:p-4" aria-label="Corrida das Certas">
      <PlacarPixel
        aoSair={aoSair}
        som={som}
        aoPausar={calmo ? undefined : () => setPausado((x) => !x)}
        pausado={pausado}
        esquerda={<Coracoes vidas={vidas} maximo={VIDAS} rotulo="corações" />}
        itens={[
          ["Portal", `${indice + 1}/${fila.length}`],
          ["Pontos", pontos],
        ]}
      />
      <div className="palco-pixel">
        <div className="space-y-2">
          <TelaPixel
            largura={L}
            altura={A}
            quadro={quadro}
            fracaoAltura={0.34}
            rotulo="Estrada com o portal Certo em cima e o portal Errado embaixo."
            aoTocar={(_, y) => decidir(y < A / 2)}
          />
          {combo >= 3 && (
            <p className="text-center font-titulo text-lg font-bold text-[var(--px-ouro)]">
              Sequência de {combo}! Pontos ×{Math.min(3, 1 + Math.floor(combo / 3))}
            </p>
          )}
        </div>
        <div className="space-y-3">
          <p
            key={indice}
            aria-live="polite"
            className="flex min-h-24 items-center border-2 border-[var(--px-borda)] p-3 text-base leading-snug font-semibold sm:text-lg xl:p-5 xl:text-2xl"
          >
            {pausado ? "Jogo em pausa." : item?.texto}
          </p>
          {aviso ? (
            <div aria-live="assertive" className="space-y-2">
              <p
                className={`font-bold ${aviso.acertou ? "text-[var(--px-verde)]" : "text-[var(--px-vermelho)]"}`}
              >
                {aviso.acertou
                  ? "Certo!"
                  : `Errou: a resposta era ${aviso.item.verdadeira ? "Certo" : "Errado"}.`}
              </p>
              {aviso.item.explicacao && (
                <p className="text-sm text-[var(--px-suave)]">{aviso.item.explicacao}</p>
              )}
              <button
                type="button"
                className="btn-pixel ouro w-full"
                autoFocus
                onClick={() => avancar(vidas, pontos)}
              >
                Continuar
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn-pixel certo min-h-16 font-titulo text-xl font-bold xl:min-h-20 xl:text-2xl"
                aria-pressed={escolha === true}
                onClick={() => decidir(true)}
              >
                ▲ Certo
              </button>
              <button
                type="button"
                className="btn-pixel errado min-h-16 font-titulo text-xl font-bold xl:min-h-20 xl:text-2xl"
                aria-pressed={escolha === false}
                onClick={() => decidir(false)}
              >
                ▼ Errado
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
