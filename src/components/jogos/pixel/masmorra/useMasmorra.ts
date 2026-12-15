"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PerguntaJogo } from "@/lib/jogos";
import {
  bonusDoMonstro,
  caminho,
  direcaoDaTecla,
  gerarAndar,
  geradorAleatorio,
  mensagemDeVitoria,
  mensagemDoAndar,
  mensagemDoItem,
  mensagemEscadaTrancada,
  moverInimigos,
  pontosDoAcerto,
  pontuacaoFinal,
  proximoAlvo,
  TOTAL_ANDARES,
  VIDAS,
  type Inimigo,
} from "@/lib/masmorra";
import { explosao, flutuar } from "@/lib/pixel";
import type { ResultadoJogo } from "../../comum";
import { useSom } from "../comum";
import {
  CASA,
  desenharBatalha,
  desenharMapa,
  PASSO,
  pintarAndar,
  type Batalha,
  type EstadoCena,
} from "./cena";

export type FaseMasmorra = "inicio" | "mapa" | "batalha" | "fim";

/** Estado e regras da Masmorra: andar, mover, batalhar, responder e terminar. */
export function useMasmorra(
  perguntas: PerguntaJogo[],
  semente: number,
  aoTerminar: (r: ResultadoJogo) => void,
) {
  const [fase, setFase] = useState<FaseMasmorra>("inicio");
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
  const g = useRef<EstadoCena>({
    andar: null,
    fundo: null,
    heroi: { x: 1, y: 1, vx: 1, vy: 1, inverter: false },
    rota: [],
    espera: 0,
    rng: geradorAleatorio(semente),
    fila: [...perguntas],
    proxima: 0,
    particulas: [],
    acertos: 0,
    total: 0,
    maiorCombo: 0,
    inicio: 0,
    pisca: 0,
    investida: 0,
    quemInveste: "heroi",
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
      setMensagem(mensagemDoAndar(numero, andar.inimigos.length));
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
        pontos: pontuacaoFinal(pts, ganhou, coracoes),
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
        } else {
          setPontos(pts + 40);
          flutuar(j.particulas, x * CASA + 8, y * CASA, "+40");
        }
        setMensagem(mensagemDoItem(item, v >= VIDAS));
      }

      if (x === andar.escada.x && y === andar.escada.y) {
        if (andar.inimigos.length) {
          setMensagem(mensagemEscadaTrancada(andar.inimigos.length));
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

  const irAteOAlvo = useCallback(() => {
    const j = g.current;
    if (!j.andar) return;
    const a = proximoAlvo(j.andar, j.heroi);
    irAte(a.x, a.y);
  }, [irAte]);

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
        const ganho = pontosDoAcerto(c);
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
    const bonus = bonusDoMonstro(b.inimigo.tipo);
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
    setMensagem(mensagemDeVitoria(b.inimigo.tipo, andar.inimigos.length));
  }, [entrarNoAndar, proximaPergunta, som, terminar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const f = estado.current.fase;
      if (f === "mapa") {
        const dir = direcaoDaTecla(e.key);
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
    j.espera -= dt;
    if (j.rota.length && j.espera <= 0) {
      const p = j.rota.shift()!;
      mover(p.x - j.heroi.x, p.y - j.heroi.y);
    }
    desenharMapa(ctx, j, andar, j.fundo, dt, t);
  };

  const quadroBatalha = (ctx: CanvasRenderingContext2D, dt: number, t: number) => {
    const b = estado.current.batalha;
    if (b) desenharBatalha(ctx, g.current, b, dt, t);
  };

  function comecar() {
    g.current.inicio = performance.now();
    entrarNoAndar(1);
    setFase("mapa");
  }

  return {
    fase,
    vidas,
    pontos,
    combo,
    numeroAndar,
    mensagem,
    batalha,
    resultado,
    venceu,
    erros,
    som,
    comecar,
    mover,
    irAte,
    irAteOAlvo,
    responder,
    continuar,
    quadroMapa,
    quadroBatalha,
  };
}
