import type { ReactNode } from "react";
import { estrelas, gradienteJogo, IconeJogo, IDENTIDADE } from "@/components/jogos/comum";
import { SpritePixel } from "@/components/jogos/pixel/comum";
import type { JOGOS } from "@/lib/hubJogos";
import type { Partida, Registro } from "@/lib/tipos";

/** Cartão de um jogo no hub: identidade, estrelas, recorde, disponibilidade e botão de jogar. */
export function CartaoJogo({
  jogo: j,
  partidas,
  recorde,
  disponivel: d,
  aoJogar,
  children,
}: {
  jogo: (typeof JOGOS)[number];
  partidas: Registro<Partida>[];
  recorde: number;
  disponivel: { ok: boolean; texto: string };
  aoJogar: () => void;
  children?: ReactNode; // extras do Flashcards (criar/refazer cartões, progresso)
}) {
  const melhores = partidas.filter((p) => p.dados.jogo === j.id);
  const melhorEstrelas = Math.max(
    0,
    ...melhores.map((p) => estrelas(p.dados.acertos, p.dados.total)),
  );
  return (
    <li className="cartao flex flex-col overflow-hidden p-0 sm:p-0">
      <div
        className="relative overflow-hidden px-5 pt-5 pb-4 text-white"
        style={{ background: gradienteJogo(j.id) }}
      >
        <span
          aria-hidden="true"
          className="absolute -top-8 -right-6 h-28 w-28 rounded-full bg-white/10"
        />
        <span
          aria-hidden="true"
          className="absolute right-16 -bottom-10 h-20 w-20 rounded-full bg-white/10"
        />
        <div className="relative flex items-start gap-3">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            {j.sprite ? (
              <SpritePixel sprite={j.sprite} tamanho={32} />
            ) : (
              <IconeJogo jogo={j.id} tamanho={26} />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="font-titulo text-xl leading-tight font-extrabold">{j.nome}</h2>
            <p className="mt-0.5 text-xs font-semibold opacity-90">
              {j.tecnica} · {IDENTIDADE[j.id].duracao}
            </p>
          </div>
        </div>
        <div className="relative mt-3 flex items-center gap-3 text-sm">
          <span
            className="flex gap-0.5"
            aria-label={`Melhor desempenho: ${melhorEstrelas} de 3 estrelas`}
          >
            {[1, 2, 3].map((n) => (
              <svg
                key={n}
                width="16"
                height="16"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className={n <= melhorEstrelas ? "" : "opacity-35"}
              >
                <path
                  d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
                  fill={n <= melhorEstrelas ? "#ffd43b" : "#fff"}
                />
              </svg>
            ))}
          </span>
          <span className="font-semibold">
            {recorde > 0 ? `Recorde: ${recorde}` : "Ainda sem partidas"}
          </span>
          {melhores.length > 0 && (
            <span className="ml-auto opacity-90">
              {melhores.length} {melhores.length === 1 ? "partida" : "partidas"}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="text-sm text-tinta-suave">{j.descricao}</p>
        <p
          className={`flex items-center gap-1.5 text-sm font-semibold ${d.ok ? "text-verde" : "text-tinta-suave"}`}
        >
          <span aria-hidden="true">{d.ok ? "●" : "○"}</span>
          {d.texto}
        </p>
        {children}
        <button
          type="button"
          className="btn-primario mt-auto min-h-12"
          disabled={!d.ok}
          style={d.ok ? { background: gradienteJogo(j.id), color: "#fff" } : undefined}
          onClick={aoJogar}
        >
          {j.id === "flashcards" ? "Revisar agora" : j.id === "horta" ? "Ir para a horta" : "Jogar"}{" "}
          <span aria-hidden="true">▶</span>
          <span className="sr-only"> {j.nome}</span>
        </button>
      </div>
    </li>
  );
}
