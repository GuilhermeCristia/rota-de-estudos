"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { embaralhar } from "@/lib/sorteio";
import type { Par } from "@/lib/jogos";
import {
  atualizarParticulas,
  contrasteAlto,
  desenhar,
  explosao,
  flutuar,
  reduzMovimento,
  type Particula,
} from "@/lib/pixel";
import { BIBLIOTECARIA, FANTASMA, LARVA, LIVRO, TRACA, type Sprite } from "@/lib/sprites";
import { TelaResultado, type ResultadoJogo } from "../comum";
import { Coracoes, InicioPixel, PlacarPixel, RevisaoErros, TelaPixel, useSom } from "./comum";

const L = 168;
const A = 104;
const LINHAS = [14, 44, 74];
const FRENTE = 40; // onde as pragas alcançam os livros
const LIVROS = 3;
const MAX_ALVOS = 12;
const AVANCO_ERRO = 22;
const AVANCO_CALMO = 22; // no modo sem pressa, cada resposta faz as pragas andarem isto

const ESPECIES: { sprite: Sprite[]; ritmo: number }[] = [
  { sprite: LARVA, ritmo: 1 },
  { sprite: TRACA, ritmo: 1.25 },
  { sprite: FANTASMA, ritmo: 0.8 },
];

interface Praga {
  id: number;
  x: number;
  destino: number;
  linha: number;
  especie: number;
  batida: number;
}

interface Magia {
  x: number;
  y: number;
  alvo: Praga;
}

export function Defesa({
  pares,
  semente,
  recorde,
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  pares: Par[];
  semente: number;
  recorde: number;
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const [baralho] = useState(() => embaralhar(pares, semente));
  const metaAlvos = Math.min(MAX_ALVOS, baralho.length);
  const [fase, setFase] = useState<"inicio" | "jogo">("inicio");
  const [calmo, setCalmo] = useState(false);
  const [fila, setFila] = useState(() => baralho.slice(0, metaAlvos));
  const [livros, setLivros] = useState(LIVROS);
  const [pontos, setPontos] = useState(0);
  const [combo, setCombo] = useState(0);
  const [derrotadas, setDerrotadas] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [recado, setRecado] = useState<{ certo: boolean; texto: string } | null>(null);
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const [erros, setErros] = useState<Par[]>([]);
  const som = useSom();

  const g = useRef({
    pragas: [] as Praga[],
    magias: [] as Magia[],
    particulas: [] as Particula[],
    proximoId: 1,
    surgidas: 0,
    relogio: 9,
    acertos: 0,
    total: 0,
    maiorCombo: 0,
    inicio: 0,
    conjura: 0,
    tremor: 0,
    respostas: 0,
    terminou: false,
  });
  const estado = useRef({ fase, calmo, fila, livros, pontos, combo, derrotadas, pausado });
  estado.current = { fase, calmo, fila, livros, pontos, combo, derrotadas, pausado };

  const atual = fila[0];
  const opcoes = useMemo(() => {
    if (!atual) return [];
    const n = g.current.total + 1;
    const outros = embaralhar(
      baralho.filter((p) => p !== atual),
      semente + n,
    )
      .slice(0, 3)
      .map((p) => p.termo);
    return embaralhar([atual.termo, ...outros], semente + n * 3);
  }, [atual, baralho, semente]);

  const terminar = useCallback(
    (ganhou: boolean, pts: number, restantes: number) => {
      const j = g.current;
      if (j.terminou) return;
      j.terminou = true;
      const r: ResultadoJogo = {
        pontos: pts + (ganhou ? restantes * 50 : 0),
        acertos: j.acertos,
        total: j.total,
        segundos: Math.round((performance.now() - j.inicio) / 1000),
        maiorCombo: j.maiorCombo,
      };
      som.tocar(ganhou ? "vitoria" : "derrota");
      setResultado(r);
      if (j.total) aoTerminar(r);
    },
    [aoTerminar, som],
  );

  const surgir = useCallback(() => {
    const j = g.current;
    if (j.surgidas >= metaAlvos) return;
    const ocupadas = j.pragas.filter((p) => p.x > L - 30).map((p) => p.linha);
    const livres = [0, 1, 2].filter((l) => !ocupadas.includes(l));
    const linha = livres.length ? livres[j.surgidas % livres.length] : j.surgidas % 3;
    const x = estado.current.calmo && reduzMovimento() ? L - 34 : L + 4;
    j.pragas.push({
      id: j.proximoId++,
      x,
      destino: x,
      linha,
      especie: j.surgidas % ESPECIES.length,
      batida: Math.random() * 4,
    });
    j.surgidas++;
  }, [metaAlvos]);

  const responder = useCallback(
    (termo: string) => {
      const s = estado.current;
      const j = g.current;
      const par = s.fila[0];
      if (s.fase !== "jogo" || s.pausado || !par || j.terminou) return;
      j.total++;
      j.respostas++;
      if (termo === par.termo) {
        const c = s.combo + 1;
        const ganho = 20 + Math.min(c - 1, 6) * 5;
        j.acertos++;
        j.maiorCombo = Math.max(j.maiorCombo, c);
        setCombo(c);
        setPontos(s.pontos + ganho);
        setFila(s.fila.slice(1));
        setDerrotadas(s.derrotadas + 1);
        setRecado({ certo: true, texto: `Isso! ${par.termo}.` });
        // a magia acerta a praga mais perto dos livros (surge uma, se não houver nenhuma à vista)
        if (!j.pragas.length) surgir();
        const alvo = [...j.pragas]
          .sort((a, b) => a.x - b.x)
          .find((p) => !j.magias.some((m) => m.alvo === p));
        if (alvo) {
          j.conjura = 0.25;
          j.magias.push({ x: 34, y: 50, alvo });
        }
        som.tocar("tiro");
      } else {
        setCombo(0);
        setFila([...s.fila.slice(1), par]);
        setErros((l) => (l.includes(par) ? l : [...l, par]));
        setRecado({ certo: false, texto: `Era “${par.termo}”. Esse conceito volta mais adiante.` });
        // errou: a praga da frente avança um salto
        const frente = [...j.pragas].sort((a, b) => a.x - b.x)[0];
        if (frente) frente.destino -= AVANCO_ERRO;
        j.tremor = 0.25;
        som.tocar("erro");
      }
      if (s.calmo) {
        for (const p of j.pragas) p.destino -= AVANCO_CALMO * ESPECIES[p.especie].ritmo;
        if (j.respostas % 2 === 1) surgir();
      }
    },
    [som, surgir],
  );

  useEffect(() => {
    if (!recado) return;
    const t = setTimeout(() => setRecado(null), recado.certo ? 1400 : 3500);
    return () => clearTimeout(t);
  }, [recado]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (estado.current.fase !== "jogo") return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) {
        const b = document.querySelectorAll<HTMLButtonElement>("[data-opcao-defesa]")[n - 1];
        b?.click();
      }
      if (e.key.toLowerCase() === "p" && !estado.current.calmo) setPausado((x) => !x);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const quadro = (ctx: CanvasRenderingContext2D, dt: number, t: number) => {
    const j = g.current;
    const s = estado.current;
    const alto = contrasteAlto();
    const parado = reduzMovimento();
    const emJogo = s.fase === "jogo" && !s.pausado && !j.terminou;

    if (emJogo && !s.calmo) {
      j.relogio -= dt;
      // quanto mais perto do fim, mais rápido surgem e andam
      const progresso = j.surgidas / metaAlvos;
      if ((j.relogio <= 0 && j.pragas.length < 4) || !j.pragas.length) {
        surgir();
        j.relogio = 9 - progresso * 4;
      }
      const velocidade = (L - FRENTE) / (30 - progresso * 12);
      for (const p of j.pragas) p.destino -= velocidade * ESPECIES[p.especie].ritmo * dt;
    }
    if (emJogo && s.calmo && !j.pragas.length) surgir();

    // fundo: parede da biblioteca e chão
    ctx.fillStyle = alto ? "#ffffff" : "#29304a";
    ctx.fillRect(0, 0, L, A);
    if (!alto) {
      ctx.fillStyle = "#333c57";
      for (const y of LINHAS) ctx.fillRect(0, y + 15, L, 3);
      ctx.fillStyle = "#3a4466";
      for (let i = 0; i < 9; i++) ctx.fillRect(48 + i * 24, 3 + (i % 2) * 2, 12, 5);
    } else {
      ctx.fillStyle = "#000000";
      for (const y of LINHAS) ctx.fillRect(0, y + 16, L, 1);
    }

    // estante com os livros que restam
    ctx.fillStyle = alto ? "#000000" : "#7a4a2b";
    ctx.fillRect(0, 0, 18, A);
    ctx.fillStyle = alto ? "#ffffff" : "#c28d5a";
    for (const y of LINHAS) ctx.fillRect(0, y + 15, 18, 2);
    LINHAS.forEach((y, i) => {
      if (i < s.livros) desenhar(ctx, LIVRO, 1, y);
    });

    j.conjura = Math.max(0, j.conjura - dt);
    j.tremor = Math.max(0, j.tremor - dt);
    const bibliotecaria = j.conjura > 0 ? 1 : 0;
    desenhar(
      ctx,
      BIBLIOTECARIA[bibliotecaria],
      20,
      44 + (parado ? 0 : Math.round(Math.sin(t * 2))),
      { branco: j.tremor > 0 && Math.floor(j.tremor * 24) % 2 === 0 },
    );

    // pragas
    for (const p of [...j.pragas]) {
      const k = parado ? 1 : Math.min(1, dt * 8);
      p.x += (p.destino - p.x) * k;
      const esp = ESPECIES[p.especie];
      const q = parado ? 0 : Math.floor(t * 4 + p.batida) % 2;
      desenhar(ctx, esp.sprite[q], p.x, LINHAS[p.linha]);
      if (p.x <= FRENTE && emJogo) {
        // alcançou a estante: come um livro
        j.pragas = j.pragas.filter((o) => o !== p);
        j.magias = j.magias.filter((m) => m.alvo !== p);
        j.surgidas = Math.max(0, j.surgidas - 1); // a praga que comeu volta para o fim da onda
        const restam = s.livros - 1;
        estado.current.livros = restam;
        setLivros(restam);
        explosao(j.particulas, 12, LINHAS[p.linha] + 8, ["#3b5dc9", "#f4f4f4"], 12);
        flutuar(j.particulas, 28, LINHAS[p.linha], "-1", "#ffa3a3");
        j.tremor = 0.3;
        som.tocar("erro");
        if (restam <= 0) terminar(false, s.pontos, 0);
      }
    }

    // magias em voo
    const vm = parado ? 1200 : 300;
    for (const m of [...j.magias]) {
      const ax = m.alvo.x + 8;
      const ay = LINHAS[m.alvo.linha] + 8;
      const dx = ax - m.x;
      const dy = ay - m.y;
      const d = Math.hypot(dx, dy);
      if (d < vm * dt + 2) {
        j.magias = j.magias.filter((o) => o !== m);
        j.pragas = j.pragas.filter((o) => o !== m.alvo);
        explosao(j.particulas, ax, ay, ["#ffcd75", "#73eff7", "#f4f4f4"]);
        flutuar(j.particulas, ax, ay - 8, "+1", "#a7f070");
        som.tocar("acerto");
        continue;
      }
      m.x += (dx / d) * vm * dt;
      m.y += (dy / d) * vm * dt;
      ctx.fillStyle = "#ffcd75";
      ctx.fillRect(Math.round(m.x) - 2, Math.round(m.y) - 2, 4, 4);
      ctx.fillStyle = "#f4f4f4";
      ctx.fillRect(Math.round(m.x) - 1, Math.round(m.y) - 1, 2, 2);
    }
    atualizarParticulas(ctx, j.particulas, dt);

    // todos os conceitos respondidos e a última magia já chegou: as pragas que sobraram fogem
    if (emJogo && !s.fila.length && !j.magias.length)
      terminar(true, estado.current.pontos, estado.current.livros);
  };

  if (resultado) {
    return (
      <TelaResultado
        jogo="defesa"
        titulo="Defesa da Biblioteca"
        resultado={resultado}
        recordeAnterior={recorde}
        aoRepetir={aoRepetir}
        aoSair={aoSair}
      >
        <RevisaoErros itens={erros.map((e) => ({ texto: e.definicao, resposta: e.termo }))} />
      </TelaResultado>
    );
  }

  if (fase === "inicio") {
    return (
      <InicioPixel
        titulo="Defesa da Biblioteca"
        sprite={BIBLIOTECARIA[1]}
        subtitulo={`${metaAlvos} pragas querem comer os seus ${LIVROS} livros`}
        regras={[
          ["Reconheça", "Leia a definição e escolha o conceito certo para lançar uma magia."],
          ["Proteja", "Cada praga que chega à estante come um livro. Sem livros, acabou."],
          ["Cuidado", "Errar faz a praga da frente dar um salto e o conceito volta depois."],
        ]}
        controles={{
          toque: "Toque no conceito certo.",
          teclado: "1 a 4 para escolher o conceito · P = pausa",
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
    <section className="painel-pixel space-y-3 p-3 sm:p-4" aria-label="Defesa da Biblioteca">
      <PlacarPixel
        aoSair={aoSair}
        som={som}
        aoPausar={calmo ? undefined : () => setPausado((x) => !x)}
        pausado={pausado}
        esquerda={<Coracoes vidas={livros} maximo={LIVROS} sprite={LIVRO} rotulo="livros" />}
        itens={[
          ["Pragas", `${derrotadas}/${metaAlvos}`],
          ["Pontos", pontos],
        ]}
      />
      <div className="palco-pixel">
        <div className="space-y-2">
          <TelaPixel
            largura={L}
            altura={A}
            quadro={quadro}
            fracaoAltura={0.32}
            rotulo={`Biblioteca sob ataque: restam ${livros} livros e ${metaAlvos - derrotadas} pragas.`}
          />
        </div>
        <div className="space-y-3">
          <p
            aria-live="polite"
            className={`min-h-6 text-center text-sm font-bold ${recado?.certo ? "text-[var(--px-verde)]" : "text-[var(--px-vermelho)]"}`}
          >
            {recado?.texto ?? (combo >= 3 ? `Sequência de ${combo}!` : "")}
          </p>
          <p
            key={atual?.termo}
            aria-live="polite"
            className="flex min-h-24 items-center border-2 border-[var(--px-borda)] p-3 text-base leading-snug font-semibold sm:text-lg xl:p-5 xl:text-2xl"
          >
            {pausado ? "Jogo em pausa." : atual ? atual.definicao : "Última magia a caminho!"}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {opcoes.map((termo, i) => (
              <button
                key={termo}
                data-opcao-defesa
                type="button"
                disabled={pausado}
                className="btn-pixel min-h-14 text-sm sm:text-base xl:min-h-20 xl:text-lg"
                onClick={() => responder(termo)}
              >
                <span className="so-mouse shrink-0 font-titulo font-bold text-[var(--px-ouro)]">
                  {i + 1}
                </span>
                <span className="min-w-0 break-words">{termo}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
