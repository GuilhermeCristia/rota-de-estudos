"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cartaoPendente, responderCartao, type Resposta } from "@/lib/cartoes";
import {
  atualizarParticulas,
  contrasteAlto,
  desenhar,
  flutuar,
  reduzMovimento,
  type Particula,
} from "@/lib/pixel";
import { GOTA, HEROI_LADO, murcha, PLANTAS, REGADOR } from "@/lib/sprites";
import { atualizar } from "@/lib/store";
import type { Cartao, Registro } from "@/lib/tipos";
import { TelaResultado, type ResultadoJogo } from "../comum";
import { InicioPixel, PlacarPixel, SpritePixel, TelaPixel, useSom } from "./comum";

const POR_PAGINA = 24;
const L = 168;
const A = 40;
const ESTAGIOS = ["semente", "broto", "muda", "planta", "botão", "em flor"];

function diasAte(proxima: string) {
  const [a, m, d] = proxima.split("-").map(Number);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(a, m - 1, d).getTime() - hoje.getTime()) / 86400000);
}

/** Cada flashcard é uma planta: a caixa de Leitner é o tamanho dela, e revisar no dia é regar. */
export function Horta({
  cartoes,
  recorde,
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  cartoes: Registro<Cartao>[];
  recorde: number;
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const [fase, setFase] = useState<"inicio" | "horta">("inicio");
  const [plantas, setPlantas] = useState(cartoes);
  const [aberta, setAberta] = useState<string | null>(null);
  const [revelada, setRevelada] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [recado, setRecado] = useState("");
  const [regadaAgora, setRegadaAgora] = useState<string | null>(null);
  const [placar, setPlacar] = useState({ pontos: 0, acertos: 0, total: 0 });
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const som = useSom();
  const inicio = useRef(0);
  const cena = useRef({ particulas: [] as Particula[], chuva: 0 });

  const pendentes = useMemo(() => plantas.filter((p) => cartaoPendente(p.dados)), [plantas]);
  // quem precisa de água primeiro; dentro disso, as mais crescidas, que têm mais a perder
  const ordem = useMemo(
    () =>
      [...plantas].sort(
        (a, b) =>
          Number(cartaoPendente(b.dados)) - Number(cartaoPendente(a.dados)) ||
          b.dados.caixa - a.dados.caixa,
      ),
    [plantas],
  );
  const paginas = Math.max(1, Math.ceil(ordem.length / POR_PAGINA));
  const visiveis = ordem.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
  const atual = plantas.find((p) => p.id === aberta);
  const emFlor = plantas.filter((p) => p.dados.caixa >= 5).length;

  const concluir = useCallback(
    (p: typeof placar) => {
      const r: ResultadoJogo = {
        ...p,
        segundos: Math.round((performance.now() - inicio.current) / 1000),
      };
      setResultado(r);
      som.tocar("vitoria");
      if (r.total) aoTerminar(r);
    },
    [aoTerminar, som],
  );

  const responder = useCallback(
    (r: Resposta) => {
      if (!atual || !revelada) return;
      const novo = responderCartao(atual.dados, r);
      atualizar("cartao", atual.id, novo); // salva sem travar a sessão
      const lista = plantas.map((p) => (p.id === atual.id ? { ...p, dados: novo } : p));
      setPlantas(lista);
      setRegadaAgora(atual.id);
      setRevelada(false);
      const acertou = r === "acertei";
      const ganho = acertou ? 20 + atual.dados.caixa * 5 : 0;
      const p = {
        pontos: placar.pontos + ganho,
        acertos: placar.acertos + (acertou ? 1 : 0),
        total: placar.total + 1,
      };
      setPlacar(p);
      if (acertou) {
        cena.current.chuva = 1;
        flutuar(cena.current.particulas, 92, 14, `+${ganho}`, "#a7f070");
        som.tocar("item");
        setRecado(
          novo.caixa > atual.dados.caixa
            ? `A planta cresceu: agora é ${ESTAGIOS[novo.caixa]}.`
            : "Planta regada.",
        );
      } else {
        som.tocar("erro");
        setRecado("A planta voltou a ser semente. Ela pede água de novo amanhã.");
      }
      const proxima = lista.find((x) => cartaoPendente(x.dados));
      if (proxima) setAberta(proxima.id);
      else {
        setAberta(null);
        concluir(p);
      }
    },
    [atual, revelada, plantas, placar, som, concluir],
  );

  useEffect(() => {
    if (fase !== "horta") return;
    const tecla = (e: KeyboardEvent) => {
      if (!aberta) return;
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        setRevelada(true);
      }
      if (e.key === "1") responder("errei");
      if (e.key === "2") responder("acertei");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fase, aberta, responder]);

  const quadro = (ctx: CanvasRenderingContext2D, dt: number, t: number) => {
    const alto = contrasteAlto();
    const parado = reduzMovimento();
    const c = cena.current;
    c.chuva = Math.max(0, c.chuva - dt);
    ctx.fillStyle = alto ? "#ffffff" : "#41a6f6";
    ctx.fillRect(0, 0, L, A);
    if (!alto) {
      // sol, nuvens e morros
      ctx.fillStyle = "#ffcd75";
      ctx.fillRect(L - 32, 5, 14, 14);
      ctx.fillRect(L - 35, 8, 20, 8);
      ctx.fillRect(L - 29, 2, 8, 20);
      ctx.fillStyle = "#f4f4f4";
      for (let i = 0; i < 3; i++) {
        const x = ((i * 90 + (parado ? 0 : t * 4)) % (L + 40)) - 30;
        ctx.fillRect(Math.round(x), 6 + i * 3, 26, 4);
        ctx.fillRect(Math.round(x) + 5, 3 + i * 3, 14, 3);
      }
      ctx.fillStyle = "#38b764";
      for (let i = 0; i < 6; i++) ctx.fillRect(i * 42 - 6, 28 - (i % 2) * 4, 44, 12);
    }
    ctx.fillStyle = alto ? "#000000" : "#7a4a2b";
    ctx.fillRect(0, 34, L, 6);
    const x = 64;
    desenhar(ctx, HEROI_LADO[0], x, 18);
    desenhar(ctx, REGADOR, x + 12, 16);
    if (c.chuva > 0 && !parado) {
      for (let i = 0; i < 5; i++) desenhar(ctx, GOTA, x + 26 + i * 6, 18 + ((t * 40 + i * 7) % 12));
    }
    atualizarParticulas(ctx, c.particulas, dt);
  };

  if (resultado) {
    return (
      <TelaResultado
        jogo="horta"
        titulo="Horta da Memória"
        resultado={resultado}
        recordeAnterior={recorde}
        aoRepetir={aoRepetir}
        aoSair={aoSair}
      >
        <p className="text-center text-sm text-tinta-suave">
          Plantas regadas voltam a pedir água nos dias certos para fixar na memória.
        </p>
      </TelaResultado>
    );
  }

  if (fase === "inicio") {
    return (
      <InicioPixel
        titulo="Horta da Memória"
        sprite={PLANTAS[5]}
        subtitulo={`${plantas.length} plantas · ${pendentes.length} ${pendentes.length === 1 ? "pede" : "pedem"} água hoje`}
        regras={[
          [
            "Regue",
            "Plantas secas estão com a revisão em dia de fazer. Toque e responda a pergunta.",
          ],
          ["Cresça", "Acertar faz a planta crescer e pedir água cada vez mais tarde."],
          ["Cuide", "Errar a devolve para semente. Ela nunca morre, só espera você voltar."],
        ]}
        controles={{
          toque: "Toque na planta, veja a resposta e diga se acertou.",
          teclado: "Espaço mostra a resposta · 1 = errei · 2 = acertei",
        }}
        aoComecar={() => {
          inicio.current = performance.now();
          setFase("horta");
          setAberta(pendentes[0]?.id ?? null);
        }}
        aoSair={aoSair}
      />
    );
  }

  const canteiros = (
    <div className="space-y-2">
      <ul
        className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-1.5 xl:grid-cols-[repeat(auto-fill,minmax(6rem,1fr))]"
        aria-label="Canteiros da horta"
      >
        {visiveis.map((p) => {
          const pede = cartaoPendente(p.dados);
          const dias = diasAte(p.dados.proxima);
          const sprite = pede ? murcha(PLANTAS[p.dados.caixa]) : PLANTAS[p.dados.caixa];
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-label={`${ESTAGIOS[p.dados.caixa]}: ${p.dados.frente}. ${pede ? "Precisa de água." : `Pede água em ${dias} ${dias === 1 ? "dia" : "dias"}.`}`}
                aria-current={p.id === aberta ? "true" : undefined}
                onClick={() => {
                  if (pede) {
                    setAberta(p.id);
                    setRevelada(false);
                    setRecado("");
                  } else {
                    setRecado(
                      `Esta planta está bem (${ESTAGIOS[p.dados.caixa]}). Pede água em ${dias} ${dias === 1 ? "dia" : "dias"}.`,
                    );
                  }
                }}
                className="relative flex w-full flex-col items-center justify-end border-2 p-1 pb-0"
                style={{
                  background: "var(--px-solo, #5a3a23)",
                  borderColor: p.id === aberta ? "var(--px-ouro)" : "var(--px-borda)",
                  minHeight: 68,
                }}
              >
                {pede && (
                  <SpritePixel
                    sprite={GOTA}
                    tamanho={14}
                    className="anim-pulsar absolute top-1 right-1"
                  />
                )}
                <SpritePixel
                  key={p.id === regadaAgora ? `r${p.dados.caixa}` : p.dados.caixa}
                  sprite={sprite}
                  tamanho={48}
                  className={`planta-pixel ${p.id === regadaAgora ? "anim-estourar" : ""}`}
                />
              </button>
            </li>
          );
        })}
      </ul>
      {paginas > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="btn-pixel min-h-10 text-sm"
            disabled={pagina === 0}
            onClick={() => setPagina(pagina - 1)}
          >
            ← Canteiro
          </button>
          <span className="font-titulo font-bold text-[var(--px-suave)]">
            {pagina + 1}/{paginas}
          </span>
          <button
            type="button"
            className="btn-pixel min-h-10 text-sm"
            disabled={pagina + 1 >= paginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Canteiro →
          </button>
        </div>
      )}
    </div>
  );

  return (
    <section className="painel-pixel space-y-3 p-3 sm:p-4" aria-label="Horta da Memória">
      <PlacarPixel
        aoSair={() => {
          // o que já foi regado conta, mesmo saindo antes de acabar
          if (placar.total)
            aoTerminar({
              ...placar,
              segundos: Math.round((performance.now() - inicio.current) / 1000),
            });
          aoSair();
        }}
        som={som}
        itens={[
          ["Com sede", pendentes.length],
          ["Em flor", emFlor],
          ["Pontos", placar.pontos],
        ]}
      />
      <TelaPixel
        largura={L}
        altura={A}
        quadro={quadro}
        fracaoAltura={0.14}
        fracaoLateral={0.2}
        rotulo="Sua horta num dia de sol."
      />
      <p role="status" className="min-h-6 text-center text-sm font-semibold text-[var(--px-verde)]">
        {recado}
      </p>
      <div className="palco-pixel">
        {atual ? (
          <div
            key={`${atual.id}-${placar.total}`}
            className="lado-pixel space-y-3 border-2 border-[var(--px-borda)] p-3"
          >
            {atual.dados.contexto && (
              <p className="text-xs font-bold tracking-wider text-[var(--px-suave)] uppercase">
                {atual.dados.contexto}
              </p>
            )}
            <p className="text-base leading-snug font-semibold whitespace-pre-line sm:text-lg xl:text-2xl">
              {atual.dados.frente}
            </p>
            {revelada ? (
              <>
                <div
                  aria-live="polite"
                  className="border-t-2 border-dashed border-[var(--px-borda)] pt-3"
                >
                  <p className="font-titulo font-bold text-[var(--px-verde)]">Resposta</p>
                  <p className="text-sm leading-relaxed whitespace-pre-line sm:text-base xl:text-xl">
                    {atual.dados.verso}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn-pixel errado min-h-14"
                    onClick={() => responder("errei")}
                  >
                    Errei <span className="so-mouse font-titulo font-bold">1</span>
                  </button>
                  <button
                    type="button"
                    className="btn-pixel certo min-h-14"
                    onClick={() => responder("acertei")}
                  >
                    Acertei <span className="so-mouse font-titulo font-bold">2</span>
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="btn-pixel ouro min-h-14 w-full"
                onClick={() => setRevelada(true)}
                autoFocus
              >
                Mostrar resposta
              </button>
            )}
          </div>
        ) : (
          <div className="lado-pixel space-y-2 border-2 border-[var(--px-borda)] p-3 text-center">
            <p className="font-titulo text-xl font-bold text-[var(--px-verde)]">
              Tudo regado por hoje!
            </p>
            <p className="text-sm text-[var(--px-suave)]">
              Toque em uma planta para ver quando ela pede água de novo.
            </p>
          </div>
        )}
        {canteiros}
      </div>
    </section>
  );
}
