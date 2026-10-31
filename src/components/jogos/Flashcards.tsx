"use client";

import { useCallback, useEffect, useState } from "react";
import { INTERVALOS, responderCartao, type Resposta } from "@/lib/jogos";
import { atualizar } from "@/lib/store";
import type { Cartao, Registro } from "@/lib/tipos";
import { BarraJogo, TelaResultado, useCronometro, type ResultadoJogo } from "./comum";

const BOTOES: { r: Resposta; rotulo: string; tecla: string; classe: string }[] = [
  { r: "errei", rotulo: "Errei", tecla: "1", classe: "border-vermelho text-vermelho hover:bg-vermelho-claro" },
  { r: "dificil", rotulo: "Difícil", tecla: "2", classe: "border-ambar text-ambar hover:bg-ambar-claro" },
  { r: "acertei", rotulo: "Acertei", tecla: "3", classe: "border-verde text-verde hover:bg-verde-claro" },
];

/**
 * Sessão de revisão espaçada: vira o cartão (Espaço) e se avalia (1, 2, 3).
 * "Errei" devolve o cartão ao fim da fila desta sessão e o agenda para amanhã.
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
  const [fila, setFila] = useState(() => cartoes.map((c) => ({ id: c.id, dados: c.dados, repetido: false })));
  const [virado, setVirado] = useState(false);
  const [contagem, setContagem] = useState({ errei: 0, dificil: 0, acertei: 0 });
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const segundos = useCronometro(!resultado);
  const atual = fila[0];

  const responder = useCallback(
    async (r: Resposta) => {
      if (!atual || !virado) return;
      const novo = responderCartao(atual.dados, r);
      atualizar("cartao", atual.id, novo); // salva sem travar a sessão
      const nova = { ...contagem, [r]: contagem[r] + 1 };
      setContagem(nova);
      // errou pela primeira vez nesta sessão: o cartão volta no fim da fila
      const resto = fila.slice(1);
      const proxima = r === "errei" && !atual.repetido ? [...resto, { ...atual, dados: novo, repetido: true }] : resto;
      setFila(proxima);
      setVirado(false);
      if (!proxima.length) {
        const total = nova.errei + nova.dificil + nova.acertei;
        const res: ResultadoJogo = { pontos: nova.acertei * 20 + nova.dificil * 10, acertos: nova.acertei + nova.dificil, total, segundos };
        setResultado(res);
        aoTerminar(res);
      }
    },
    [atual, virado, contagem, fila, segundos, aoTerminar]
  );

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || resultado) return;
      if (e.key === " ") {
        e.preventDefault();
        setVirado(true);
      }
      const b = BOTOES.find((x) => x.tecla === e.key);
      if (b) responder(b.r);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [responder, resultado]);

  if (resultado) {
    return (
      <TelaResultado titulo="Flashcards" resultado={resultado} recordeAnterior={recorde} aoRepetir={aoRepetir} aoSair={aoSair}>
        <p className="text-center text-sm text-tinta-suave">
          {contagem.acertei} acertei · {contagem.dificil} difícil · {contagem.errei} errei. Os cartões voltam nos dias certos para fixar na memória.
        </p>
      </TelaResultado>
    );
  }

  if (!atual) return null;
  const caixa = atual.dados.caixa;
  return (
    <section className="cartao space-y-5" aria-label="Flashcards">
      <BarraJogo
        titulo="Flashcards"
        placar={[
          ["Restam", fila.length],
          ["Acertos", contagem.acertei + contagem.dificil],
        ]}
        aoSair={aoSair}
      />
      <div className="flex items-center gap-2 text-xs text-tinta-suave">
        <span>Domínio deste cartão:</span>
        <span className="flex gap-1" aria-label={`Caixa ${caixa} de 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={`h-2 w-5 rounded-full ${n <= caixa ? "bg-verde" : "bg-linha"}`} />
          ))}
        </span>
      </div>

      <div className="rounded-3xl border-2 border-linha bg-papel p-6 sm:p-8" aria-live="polite">
        <p className="sobrelinha mb-2">Pergunta</p>
        <p className="whitespace-pre-line text-lg font-semibold leading-relaxed sm:text-xl">{atual.dados.frente}</p>
        {virado && (
          <div className="surgir mt-5 border-t border-linha pt-5">
            <p className="sobrelinha mb-2 text-verde">Resposta</p>
            <p className="whitespace-pre-line leading-relaxed">{atual.dados.verso}</p>
          </div>
        )}
      </div>

      {!virado ? (
        <button type="button" className="btn-primario w-full min-h-14 text-lg" onClick={() => setVirado(true)} autoFocus>
          Mostrar resposta <kbd className="ml-2 text-xs opacity-80">Espaço</kbd>
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {BOTOES.map((b) => (
            <button key={b.r} type="button" className={`btn-secundario min-h-14 border-2 ${b.classe}`} onClick={() => responder(b.r)}>
              <span className="flex flex-col leading-tight">
                {b.rotulo}
                <span className="text-xs font-normal opacity-80">
                  {b.r === "errei" ? "amanhã" : b.r === "dificil" ? `${Math.max(1, Math.round(INTERVALOS[Math.max(1, caixa)] / 2))} d` : `${INTERVALOS[Math.min(5, caixa + 1)]} d`} · {b.tecla}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
