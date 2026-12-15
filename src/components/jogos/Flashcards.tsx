"use client";

import { useCallback, useEffect, useState } from "react";
import { INTERVALOS, responderCartao, type Resposta } from "@/lib/cartoes";
import { atualizar } from "@/lib/store";
import type { Cartao, Registro } from "@/lib/tipos";
import {
  BarraJogo,
  gradienteJogo,
  TelaResultado,
  useCronometro,
  usePontosFlutuantes,
  type ResultadoJogo,
} from "./comum";

const BOTOES: { r: Resposta; rotulo: string; tecla: string; classe: string }[] = [
  {
    r: "errei",
    rotulo: "Errei",
    tecla: "1",
    classe: "border-vermelho text-vermelho hover:bg-vermelho-claro",
  },
  {
    r: "acertei",
    rotulo: "Acertei",
    tecla: "2",
    classe: "border-verde text-verde hover:bg-verde-claro",
  },
];

function quandoVolta(r: Resposta, caixa: number) {
  if (r === "errei") return "amanhã";
  const dias = INTERVALOS[Math.min(5, caixa + 1)];
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

/**
 * Sessão de revisão espaçada no estilo do Anki: a pergunta fica na carta e a resposta
 * aparece embaixo (Espaço ou clique); depois a pessoa se avalia (1 = errei, 2 = acertei).
 * "Errei" devolve a carta ao fim da fila desta sessão e a agenda para amanhã.
 */
export function Flashcards({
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
  const [fila, setFila] = useState(() =>
    cartoes.map((c) => ({ id: c.id, dados: c.dados, repetido: false })),
  );
  const [revelada, setRevelada] = useState(false);
  const [contagem, setContagem] = useState({ errei: 0, acertei: 0 });
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const segundos = useCronometro(!resultado);
  const { lancar, camada } = usePontosFlutuantes();
  const atual = fila[0];
  const feitos = contagem.errei + contagem.acertei;

  const responder = useCallback(
    async (r: Resposta) => {
      if (!atual || !revelada) return;
      const novo = responderCartao(atual.dados, r);
      atualizar("cartao", atual.id, novo); // salva sem travar a sessão
      const nova = { ...contagem, [r]: contagem[r] + 1 };
      setContagem(nova);
      if (r === "acertei") lancar("+20");
      // errou pela primeira vez nesta sessão: a carta volta no fim da fila
      const resto = fila.slice(1);
      const proxima =
        r === "errei" && !atual.repetido
          ? [...resto, { ...atual, dados: novo, repetido: true }]
          : resto;
      setFila(proxima);
      setRevelada(false);
      if (!proxima.length) {
        const res: ResultadoJogo = {
          pontos: nova.acertei * 20,
          acertos: nova.acertei,
          total: nova.errei + nova.acertei,
          segundos,
        };
        setResultado(res);
        aoTerminar(res);
      }
    },
    [atual, revelada, contagem, fila, segundos, aoTerminar, lancar],
  );

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        resultado
      )
        return;
      if (e.key === " ") {
        e.preventDefault();
        setRevelada(true);
      }
      const b = BOTOES.find((x) => x.tecla === e.key);
      if (b) responder(b.r);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [responder, resultado]);

  if (resultado) {
    return (
      <TelaResultado
        jogo="flashcards"
        titulo="Flashcards"
        resultado={resultado}
        recordeAnterior={recorde}
        aoRepetir={aoRepetir}
        aoSair={aoSair}
      >
        <div className="mx-auto grid max-w-xs grid-cols-2 gap-2 text-center text-sm">
          {BOTOES.map((b) => (
            <div key={b.r} className={`rounded-2xl border-2 p-2 ${b.classe}`}>
              <p className="font-titulo text-2xl font-extrabold">{contagem[b.r]}</p>
              <p className="font-semibold">{b.rotulo}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-tinta-suave">
          As cartas voltam nos dias certos para fixar na memória.
        </p>
      </TelaResultado>
    );
  }

  if (!atual) return null;
  const caixa = atual.dados.caixa;
  const total = feitos + fila.length;
  return (
    <section className="cartao space-y-5" aria-label="Flashcards">
      <BarraJogo
        jogo="flashcards"
        titulo="Flashcards"
        placar={[
          ["Restam", fila.length],
          ["Acertos", contagem.acertei],
        ]}
        extra={camada}
        aoSair={aoSair}
      />
      <div
        className="h-2.5 overflow-hidden rounded-full bg-linha"
        role="progressbar"
        aria-label="Progresso da revisão"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={feitos}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{
            width: `${(feitos / Math.max(1, total)) * 100}%`,
            background: gradienteJogo("flashcards"),
          }}
        />
      </div>

      {/* o monte: até duas cartas aparecem atrás da atual */}
      <div className="relative pb-4">
        {fila.length > 2 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-6 top-4 bottom-0 rounded-3xl border-2 border-linha bg-papel opacity-50"
          />
        )}
        {fila.length > 1 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-3 top-2 bottom-2 rounded-3xl border-2 border-linha bg-papel opacity-80"
          />
        )}
        <div
          key={`${atual.id}-${feitos}`}
          role={revelada ? undefined : "button"}
          tabIndex={revelada ? undefined : 0}
          onClick={() => setRevelada(true)}
          onKeyDown={(e) => e.key === "Enter" && setRevelada(true)}
          aria-label={revelada ? undefined : "Carta: toque para ver a resposta"}
          className={`anim-entrar relative flex min-h-60 flex-col rounded-3xl border-2 bg-superficie p-6 shadow-md transition-colors sm:p-8 ${
            revelada ? "border-verde/60" : "cursor-pointer border-linha hover:border-destaque/50"
          }`}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            {/* o tema evita perguntas ambíguas ("classificação" em quê?) */}
            <span className="sobrelinha min-w-0 truncate" title={atual.dados.contexto}>
              {atual.dados.contexto ?? "Pergunta"}
            </span>
            <span className="flex shrink-0 gap-1" aria-label={`Domínio: caixa ${caixa} de 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-2 w-4 rounded-full ${n <= caixa ? "" : "bg-linha"}`}
                  style={n <= caixa ? { background: gradienteJogo("flashcards") } : undefined}
                />
              ))}
            </span>
          </div>
          <p
            className={`text-lg leading-relaxed font-semibold whitespace-pre-line sm:text-xl ${revelada ? "" : "my-auto"}`}
          >
            {atual.dados.frente}
          </p>
          {revelada ? (
            // a pergunta continua visível e a resposta aparece embaixo, como no Anki
            <div
              className="surgir mt-5 border-t-2 border-dashed border-verde/50 pt-5"
              aria-live="polite"
            >
              <span className="sobrelinha mb-2 block text-verde">Resposta</span>
              <p className="leading-relaxed whitespace-pre-line">{atual.dados.verso}</p>
            </div>
          ) : (
            <p className="mt-4 text-center text-xs text-tinta-suave">
              Pense na resposta e toque na carta (ou aperte Espaço)
            </p>
          )}
        </div>
      </div>

      {!revelada ? (
        <button
          type="button"
          className="btn-primario min-h-14 w-full text-lg"
          onClick={() => setRevelada(true)}
          style={{ background: gradienteJogo("flashcards"), color: "#fff" }}
        >
          Mostrar resposta <kbd className="ml-2 rounded bg-black/15 px-1.5 text-xs">Espaço</kbd>
        </button>
      ) : (
        <div className="anim-entrar grid grid-cols-2 gap-3">
          {BOTOES.map((b) => (
            <button
              key={b.r}
              type="button"
              className={`btn-secundario min-h-16 border-2 ${b.classe}`}
              onClick={() => responder(b.r)}
            >
              <span className="flex flex-col leading-tight">
                <span className="text-base font-bold">{b.rotulo}</span>
                <span className="text-xs font-normal opacity-90">
                  volta em {quandoVolta(b.r, caixa)} · <kbd>{b.tecla}</kbd>
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
