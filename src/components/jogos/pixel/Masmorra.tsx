"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PerguntaJogo } from "@/lib/jogos";
import {
  caminho,
  gerarAndar,
  geradorAleatorio,
  moverInimigos,
  NOME_INIMIGO,
  proximoAlvo,
  TAMANHO,
  TOTAL_ANDARES,
  type Andar,
  type Inimigo,
  type TipoInimigo,
} from "@/lib/masmorra";
import {
  atualizarParticulas,
  contrasteAlto,
  desenhar,
  explosao,
  flutuar,
  reduzMovimento,
  type Particula,
} from "@/lib/pixel";
import {
  BAU,
  ESQUELETO,
  GOSMA,
  HEROI_FRENTE,
  HEROI_LADO,
  MORCEGO,
  POCAO,
  PROVA,
  type Sprite,
} from "@/lib/sprites";
import { TelaResultado, type ResultadoJogo } from "../comum";
import { Coracoes, InicioPixel, PlacarPixel, RevisaoErros, TelaPixel, useSom } from "./comum";

const CASA = 16;
const LADO = TAMANHO * CASA;
const VIDAS = 5;
const PASSO = 0.11; // segundos entre passos

const SPRITES: Record<TipoInimigo, Sprite[]> = {
  gosma: GOSMA,
  morcego: MORCEGO,
  esqueleto: ESQUELETO,
  prova: PROVA,
};

interface Batalha {
  inimigo: Inimigo;
  pergunta: PerguntaJogo;
  escolha: number | null;
}

/** Piso e paredes num canvas à parte: só mudam quando troca de andar. */
function pintarAndar(andar: Andar) {
  const c = document.createElement("canvas");
  c.width = c.height = LADO;
  const ctx = c.getContext("2d")!;
  const alto = contrasteAlto();
  const rng = geradorAleatorio(andar.numero * 31 + andar.inicio.x);
  andar.paredes.forEach((linha, y) =>
    linha.forEach((parede, x) => {
      const px = x * CASA;
      const py = y * CASA;
      if (alto) {
        ctx.fillStyle = parede ? "#000000" : "#ffffff";
        ctx.fillRect(px, py, CASA, CASA);
        return;
      }
      if (!parede) {
        ctx.fillStyle = "#333c57";
        ctx.fillRect(px, py, CASA, CASA);
        ctx.fillStyle = "#29304a";
        ctx.fillRect(px, py, CASA, 1);
        ctx.fillRect(px, py, 1, CASA);
        for (let i = 0; i < 3; i++)
          if (rng() < 0.6)
            ctx.fillRect(px + 2 + Math.floor(rng() * 12), py + 2 + Math.floor(rng() * 12), 2, 1);
        // sombra da parede de cima
        if (andar.paredes[y - 1]?.[x]) {
          ctx.fillStyle = "#1f2438";
          ctx.fillRect(px, py, CASA, 3);
        }
        return;
      }
      ctx.fillStyle = "#566c86";
      ctx.fillRect(px, py, CASA, CASA);
      ctx.fillStyle = "#29366f";
      for (const [fy, desloc] of [
        [4, 0],
        [8, 4],
        [12, 0],
      ] as const) {
        ctx.fillRect(px, py + fy, CASA, 1);
        ctx.fillRect(px + 8 - desloc, py + fy - 3, 1, 3);
      }
      ctx.fillStyle = "#94b0c2";
      ctx.fillRect(px, py, CASA, 1);
    }),
  );
  return c;
}

function desenharEscada(ctx: CanvasRenderingContext2D, andar: Andar, t: number) {
  const x = andar.escada.x * CASA;
  const y = andar.escada.y * CASA;
  const aberta = andar.inimigos.length === 0;
  ctx.fillStyle = "#1a1c2c";
  ctx.fillRect(x + 1, y + 1, 14, 14);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = ["#94b0c2", "#566c86", "#333c57", "#29304a"][i];
    ctx.fillRect(x + 2 + i, y + 2 + i * 3, 12 - i, 3);
  }
  if (aberta) {
    if (Math.floor(t * 3) % 2 === 0 || reduzMovimento()) {
      ctx.fillStyle = "#a7f070";
      ctx.fillRect(x, y, 16, 1);
      ctx.fillRect(x, y + 15, 16, 1);
      ctx.fillRect(x, y, 1, 16);
      ctx.fillRect(x + 15, y, 1, 16);
    }
  } else {
    // grades: a escada só abre com a sala limpa
    ctx.fillStyle = "#ef7d57";
    for (const gx of [2, 7, 12]) ctx.fillRect(x + gx, y + 1, 2, 14);
    ctx.fillRect(x + 1, y + 7, 14, 2);
  }
}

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
  const [fase, setFase] = useState<"inicio" | "mapa" | "batalha" | "fim">("inicio");
  const [vidas, setVidas] = useState(VIDAS);
  const [pontos, setPontos] = useState(0);
  const [combo, setCombo] = useState(0);
  const [numeroAndar, setNumeroAndar] = useState(1);
  const [mensagem, setMensagem] = useState("");
  const [batalha, setBatalha] = useState<Batalha | null>(null);
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const [venceu, setVenceu] = useState(false);
  const [erros, setErros] = useState<PerguntaJogo[]>([]);
  const som = useSom();

  // estado que muda a cada quadro fica fora do React
  const g = useRef({
    andar: null as Andar | null,
    fundo: null as HTMLCanvasElement | null,
    heroi: { x: 1, y: 1, vx: 1, vy: 1, inverter: false },
    rota: [] as { x: number; y: number }[],
    espera: 0,
    rng: geradorAleatorio(semente),
    fila: [...perguntas],
    proxima: 0,
    particulas: [] as Particula[],
    acertos: 0,
    total: 0,
    maiorCombo: 0,
    inicio: 0,
    pisca: 0,
    investida: 0,
    quemInveste: "heroi" as "heroi" | "inimigo",
    vidaVisivel: 0,
  });
  const estado = useRef({ fase, vidas, pontos, combo, batalha, numeroAndar });
  estado.current = { fase, vidas, pontos, combo, batalha, numeroAndar };

  const entrarNoAndar = useCallback(
    (numero: number) => {
      const andar = gerarAndar(numero, semente);
      const j = g.current;
      j.andar = andar;
      j.fundo = pintarAndar(andar);
      j.heroi = {
        x: andar.inicio.x,
        y: andar.inicio.y,
        vx: andar.inicio.x,
        vy: andar.inicio.y,
        inverter: false,
      };
      j.rota = [];
      setNumeroAndar(numero);
      setMensagem(
        numero === TOTAL_ANDARES
          ? "Último andar: a Prova Viva guarda a escada!"
          : `Andar ${numero} de ${TOTAL_ANDARES}: derrote os ${andar.inimigos.length} monstros para abrir a escada.`,
      );
    },
    [semente],
  );

  const proximaPergunta = useCallback(() => {
    const j = g.current;
    const p = j.fila[j.proxima % j.fila.length];
    j.proxima++;
    return p;
  }, []);

  const comecarBatalha = useCallback(
    (inimigo: Inimigo) => {
      const j = g.current;
      j.rota = [];
      j.vidaVisivel = inimigo.vida;
      setBatalha({ inimigo, pergunta: proximaPergunta(), escolha: null });
      setFase("batalha");
    },
    [proximaPergunta],
  );

  const terminar = useCallback(
    (ganhou: boolean, pts: number, coracoes: number) => {
      const j = g.current;
      const r: ResultadoJogo = {
        pontos: pts + (ganhou ? coracoes * 30 : 0),
        acertos: j.acertos,
        total: j.total,
        segundos: Math.round((performance.now() - j.inicio) / 1000),
        maiorCombo: j.maiorCombo,
      };
      setVenceu(ganhou);
      setResultado(r);
      setFase("fim");
      som.tocar(ganhou ? "vitoria" : "derrota");
      if (j.total) aoTerminar(r);
    },
    [aoTerminar, som],
  );

  const mover = useCallback(
    (dx: number, dy: number) => {
      const j = g.current;
      const andar = j.andar;
      const { fase: f, vidas: v, pontos: pts, numeroAndar: n } = estado.current;
      if (!andar || f !== "mapa") return;
      const h = j.heroi;
      if (dx) h.inverter = dx < 0;
      const x = h.x + dx;
      const y = h.y + dy;
      if (andar.paredes[y]?.[x] !== false) {
        j.rota = [];
        return;
      }
      const alvo = andar.inimigos.find((m) => m.x === x && m.y === y);
      if (alvo) {
        comecarBatalha(alvo);
        return;
      }
      h.x = x;
      h.y = y;
      j.espera = PASSO;
      som.tocar("passo");

      const item = andar.itens.find((i) => i.x === x && i.y === y);
      if (item) {
        andar.itens = andar.itens.filter((i) => i !== item);
        som.tocar("item");
        explosao(j.particulas, x * CASA + 8, y * CASA + 8, ["#ffcd75", "#f4f4f4"], 8);
        if (v < VIDAS) {
          setVidas(v + 1);
          flutuar(j.particulas, x * CASA + 8, y * CASA, "+1", "#ef7d57");
          setMensagem(
            item.tipo === "bau"
              ? "Baú aberto: você recuperou um coração!"
              : "Poção: você recuperou um coração!",
          );
        } else {
          setPontos(pts + 40);
          flutuar(j.particulas, x * CASA + 8, y * CASA, "+40");
          setMensagem("Você achou 40 pontos de bônus!");
        }
      }

      if (x === andar.escada.x && y === andar.escada.y) {
        if (andar.inimigos.length) {
          setMensagem(
            `A escada está trancada: faltam ${andar.inimigos.length} ${andar.inimigos.length === 1 ? "monstro" : "monstros"}.`,
          );
        } else if (n === TOTAL_ANDARES) {
          terminar(true, pts, v);
          return;
        } else {
          som.tocar("vitoria");
          entrarNoAndar(n + 1);
          return;
        }
      }

      const atacante = moverInimigos(andar, h, j.rng);
      if (atacante) comecarBatalha(atacante);
    },
    [comecarBatalha, entrarNoAndar, som, terminar],
  );

  const irAte = useCallback((x: number, y: number) => {
    const j = g.current;
    if (!j.andar || estado.current.fase !== "mapa") return;
    j.rota = caminho(j.andar, j.heroi, { x, y });
  }, []);

  const responder = useCallback(
    (i: number) => {
      const b = estado.current.batalha;
      if (!b || b.escolha !== null) return;
      const j = g.current;
      j.total++;
      const certo = i === b.pergunta.correta;
      setBatalha({ ...b, escolha: i });
      j.investida = 0.3;
      j.quemInveste = certo ? "heroi" : "inimigo";
      j.pisca = 0.35;
      if (certo) {
        const c = estado.current.combo + 1;
        const ganho = 20 + Math.min(c - 1, 5) * 5;
        j.acertos++;
        j.maiorCombo = Math.max(j.maiorCombo, c);
        b.inimigo.vida--;
        j.vidaVisivel = b.inimigo.vida;
        setCombo(c);
        setPontos(estado.current.pontos + ganho);
        flutuar(j.particulas, 132, 18, `+${ganho}`);
        explosao(j.particulas, 132, 36, ["#ffcd75", "#f4f4f4", "#ef7d57"]);
        som.tocar("acerto");
      } else {
        setCombo(0);
        setVidas(estado.current.vidas - 1);
        // a pergunta errada volta mais adiante
        j.fila.push(b.pergunta);
        setErros((l) => (l.includes(b.pergunta) ? l : [...l, b.pergunta]));
        flutuar(j.particulas, 36, 18, "-1", "#ffa3a3");
        explosao(j.particulas, 36, 36, ["#b13e53", "#ef7d57"]);
        som.tocar("erro");
      }
    },
    [som],
  );

  const continuar = useCallback(() => {
    const b = estado.current.batalha;
    if (!b || b.escolha === null) return;
    const j = g.current;
    const { vidas: v, pontos: pts, numeroAndar: n } = estado.current;
    if (v <= 0) {
      terminar(false, pts, 0);
      return;
    }
    if (b.inimigo.vida > 0) {
      setBatalha({ inimigo: b.inimigo, pergunta: proximaPergunta(), escolha: null });
      return;
    }
    const andar = j.andar!;
    andar.inimigos = andar.inimigos.filter((m) => m !== b.inimigo);
    const bonus = b.inimigo.tipo === "prova" ? 100 : 0;
    if (bonus) setPontos(pts + bonus);
    // limpou a sala em cima da escada trancada: não há mais para onde andar, então já sobe
    if (!andar.inimigos.length && j.heroi.x === andar.escada.x && j.heroi.y === andar.escada.y) {
      if (n === TOTAL_ANDARES) {
        terminar(true, pts + bonus, v);
        return;
      }
      setBatalha(null);
      setFase("mapa");
      j.espera = PASSO;
      som.tocar("vitoria");
      entrarNoAndar(n + 1);
      return;
    }
    setBatalha(null);
    setFase("mapa");
    j.espera = PASSO;
    explosao(
      j.particulas,
      b.inimigo.x * CASA + 8,
      b.inimigo.y * CASA + 8,
      ["#f4f4f4", "#a7f070"],
      10,
    );
    setMensagem(
      andar.inimigos.length
        ? `${NOME_INIMIGO[b.inimigo.tipo]} derrotado! Faltam ${andar.inimigos.length}.`
        : "Sala limpa: a escada abriu! Vá até ela.",
    );
  }, [entrarNoAndar, proximaPergunta, som, terminar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const f = estado.current.fase;
      if (f === "mapa") {
        const d: Record<string, [number, number]> = {
          arrowup: [0, -1],
          w: [0, -1],
          arrowdown: [0, 1],
          s: [0, 1],
          arrowleft: [-1, 0],
          a: [-1, 0],
          arrowright: [1, 0],
          d: [1, 0],
        };
        const dir = d[e.key.toLowerCase()];
        if (dir) {
          e.preventDefault(); // as setas não rolam a página durante o jogo
          if (g.current.espera <= 0) {
            g.current.rota = [];
            mover(dir[0], dir[1]);
          }
        }
      } else if (f === "batalha") {
        const n = Number(e.key);
        if (n >= 1 && n <= (estado.current.batalha?.pergunta.alternativas.length ?? 0))
          responder(n - 1);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [mover, responder]);

  const quadroMapa = (ctx: CanvasRenderingContext2D, dt: number, t: number) => {
    const j = g.current;
    const andar = j.andar;
    if (!andar || !j.fundo) return;
    const calmo = reduzMovimento();
    j.espera -= dt;
    if (j.rota.length && j.espera <= 0) {
      const p = j.rota.shift()!;
      mover(p.x - j.heroi.x, p.y - j.heroi.y);
    }
    const h = j.heroi;
    const k = calmo ? 1 : Math.min(1, dt * 18);
    h.vx += (h.x - h.vx) * k;
    h.vy += (h.y - h.vy) * k;
    const andando = Math.abs(h.x - h.vx) + Math.abs(h.y - h.vy) > 0.05;

    ctx.drawImage(j.fundo, 0, 0);
    desenharEscada(ctx, andar, t);
    for (const i of andar.itens)
      desenhar(ctx, i.tipo === "bau" ? BAU : POCAO, i.x * CASA, i.y * CASA);
    const quadro = calmo ? 0 : Math.floor(t * 3) % 2;
    for (const m of andar.inimigos) desenhar(ctx, SPRITES[m.tipo][quadro], m.x * CASA, m.y * CASA);
    if (j.rota.length) {
      const fim = j.rota[j.rota.length - 1];
      ctx.fillStyle = "#ffcd75";
      ctx.fillRect(fim.x * CASA + 6, fim.y * CASA + 6, 4, 4);
    }
    desenhar(
      ctx,
      HEROI_FRENTE[andando && !calmo ? Math.floor(t * 10) % 2 : 0],
      h.vx * CASA,
      h.vy * CASA,
      { inverter: h.inverter },
    );
    atualizarParticulas(ctx, j.particulas, dt);
  };

  const quadroBatalha = (ctx: CanvasRenderingContext2D, dt: number, t: number) => {
    const j = g.current;
    const b = estado.current.batalha;
    if (!b) return;
    const alto = contrasteAlto();
    const calmo = reduzMovimento();
    ctx.fillStyle = alto ? "#ffffff" : "#29304a";
    ctx.fillRect(0, 0, 176, 72);
    if (alto) {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 55, 176, 2);
    } else {
      ctx.fillStyle = "#566c86";
      for (let i = 0; i < 12; i++) ctx.fillRect(i * 16 - (i % 2) * 4, 8 + (i % 3) * 10, 8, 2);
      ctx.fillStyle = "#333c57";
      ctx.fillRect(0, 55, 176, 17);
      ctx.fillStyle = "#94b0c2";
      ctx.fillRect(0, 55, 176, 1);
    }
    j.investida = Math.max(0, j.investida - dt);
    j.pisca = Math.max(0, j.pisca - dt);
    const salto = calmo ? 0 : Math.sin((j.investida / 0.3) * Math.PI) * 22;
    const heroiX = 22 + (j.quemInveste === "heroi" ? salto : 0);
    const monstroX = 110 - (j.quemInveste === "inimigo" ? salto : 0);
    const piscando = j.pisca > 0 && Math.floor(j.pisca * 20) % 2 === 0;
    const quadro = calmo ? 0 : Math.floor(t * 3) % 2;
    desenhar(ctx, HEROI_LADO[0], heroiX, 24, {
      escala: 2,
      branco: piscando && j.quemInveste === "inimigo",
    });
    if (b.inimigo.vida > 0 || j.pisca > 0) {
      desenhar(ctx, SPRITES[b.inimigo.tipo][quadro], monstroX, 24, {
        escala: 2,
        inverter: true,
        branco: piscando && j.quemInveste === "heroi",
      });
    }
    // vida do monstro
    const larguraVida = 34;
    const bx = 110 - 2;
    ctx.fillStyle = "#1a1c2c";
    ctx.fillRect(bx, 8, larguraVida + 2, 7);
    ctx.fillStyle = "#566c86";
    ctx.fillRect(bx + 1, 9, larguraVida, 5);
    ctx.fillStyle = "#b13e53";
    ctx.fillRect(
      bx + 1,
      9,
      Math.round((Math.max(0, j.vidaVisivel) / b.inimigo.vidaMax) * larguraVida),
      5,
    );
    atualizarParticulas(ctx, j.particulas, dt);
  };

  if (resultado) {
    return (
      <div className="space-y-3">
        <p
          role="status"
          className={`fonte-pixel text-center text-3xl font-bold ${venceu ? "text-verde" : "text-vermelho"}`}
        >
          {venceu ? "Você venceu a Prova Viva!" : "A masmorra venceu desta vez…"}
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
            itens={erros.map((p) => ({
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
        aoComecar={() => {
          g.current.inicio = performance.now();
          entrarNoAndar(1);
          setFase("mapa");
        }}
        aoSair={aoSair}
      />
    );
  }

  const placar = (
    <PlacarPixel
      aoSair={aoSair}
      som={som}
      esquerda={<Coracoes vidas={vidas} maximo={VIDAS} rotulo="corações" />}
      itens={[
        ["Andar", `${numeroAndar}/${TOTAL_ANDARES}`],
        ["Pontos", pontos],
      ]}
    />
  );

  if (fase === "batalha" && batalha) {
    const { pergunta, escolha, inimigo } = batalha;
    const respondeu = escolha !== null;
    const acertou = escolha === pergunta.correta;
    return (
      <section
        className="painel-pixel space-y-3 p-3 sm:p-4"
        aria-label={`Batalha contra ${NOME_INIMIGO[inimigo.tipo]}`}
      >
        {placar}
        <div className="palco-pixel">
          <div className="space-y-2">
            <TelaPixel
              largura={176}
              altura={72}
              quadro={quadroBatalha}
              fracaoAltura={0.28}
              rotulo={`Você contra ${NOME_INIMIGO[inimigo.tipo]}, com ${Math.max(0, inimigo.vida)} de ${inimigo.vidaMax} de vida.`}
            />
            <p className="text-center font-titulo text-lg font-bold text-[var(--px-ouro)]">
              {NOME_INIMIGO[inimigo.tipo]}
              {combo >= 2 ? ` · sequência de ${combo}` : ""}
            </p>
          </div>
          <div className="space-y-3">
            <p
              key={pergunta.enunciado}
              className="text-base leading-snug font-semibold whitespace-pre-line sm:text-lg xl:text-xl"
            >
              {pergunta.enunciado}
            </p>
            <div className="grid gap-2">
              {pergunta.alternativas.map((a, i) => {
                const marca = !respondeu
                  ? ""
                  : i === pergunta.correta
                    ? "certo"
                    : i === escolha
                      ? "errado"
                      : "";
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={respondeu}
                    className={`btn-pixel justify-start text-left text-sm font-semibold sm:text-base xl:text-lg ${marca}`}
                    onClick={() => responder(i)}
                  >
                    <span className="shrink-0 font-titulo font-bold text-[var(--px-ouro)]">
                      {respondeu && i === pergunta.correta
                        ? "✓"
                        : respondeu && i === escolha
                          ? "✗"
                          : i + 1}
                    </span>
                    <span>{a}</span>
                  </button>
                );
              })}
            </div>
            <div aria-live="assertive">
              {respondeu && (
                <div className="space-y-2">
                  <p
                    className={`font-bold ${acertou ? "text-[var(--px-verde)]" : "text-[var(--px-vermelho)]"}`}
                  >
                    {acertou
                      ? "Golpe certeiro!"
                      : `O monstro atacou! A resposta era: ${pergunta.alternativas[pergunta.correta]}`}
                  </p>
                  {pergunta.explicacao && (
                    <p className="text-sm text-[var(--px-suave)]">{pergunta.explicacao}</p>
                  )}
                  <button
                    type="button"
                    className="btn-pixel ouro w-full"
                    autoFocus
                    onClick={continuar}
                  >
                    Continuar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const dpad: [string, string, number, number, string][] = [
    ["↑", "Andar para cima", 0, -1, "col-start-2 row-start-1"],
    ["←", "Andar para a esquerda", -1, 0, "col-start-1 row-start-2"],
    ["→", "Andar para a direita", 1, 0, "col-start-3 row-start-2"],
    ["↓", "Andar para baixo", 0, 1, "col-start-2 row-start-3"],
  ];
  return (
    <section className="painel-pixel space-y-3 p-3 sm:p-4" aria-label="Masmorra do Saber">
      {placar}
      <div className="palco-pixel">
        <TelaPixel
          largura={LADO}
          altura={LADO}
          quadro={quadroMapa}
          fracaoAltura={0.58}
          rotulo="Mapa da masmorra. Use o direcional ou o botão de ir até o alvo."
          aoTocar={(x, y) => irAte(Math.floor(x / CASA), Math.floor(y / CASA))}
        />
        <div className="space-y-3">
          <p
            role="status"
            className="min-h-12 border-2 border-[var(--px-borda)] p-2 text-sm font-semibold sm:text-base xl:p-4 xl:text-xl"
          >
            {mensagem}
          </p>
          <div className="flex items-center justify-between gap-3">
            <div className="so-toque grid-cols-3 grid-rows-3 gap-1">
              {dpad.map(([seta, rotulo, dx, dy, lugar]) => (
                <button
                  key={seta}
                  type="button"
                  aria-label={rotulo}
                  className={`btn-pixel h-12 w-12 p-0 text-xl ${lugar}`}
                  onClick={() => mover(dx, dy)}
                >
                  {seta}
                </button>
              ))}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <button
                type="button"
                className="btn-pixel ouro w-full"
                onClick={() => {
                  const j = g.current;
                  if (!j.andar) return;
                  const a = proximoAlvo(j.andar, j.heroi);
                  irAte(a.x, a.y);
                }}
              >
                Ir até o alvo
              </button>
              <p className="so-mouse text-sm text-[var(--px-suave)]">
                Setas ou WASD para andar, ou clique em uma casa.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
