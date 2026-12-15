import { gradienteJogo, IconeJogo } from "@/components/jogos/comum";
import { cartaoPendente } from "@/lib/cartoes";
import { JOGOS } from "@/lib/hubJogos";
import type { Cartao, MapaMental, Partida, Questionario, Registro, Resumo } from "@/lib/tipos";

/* Partes da página de mini games em volta dos cartões dos jogos. */

export function NumerosJogos({
  partidas,
  cartoes,
}: {
  partidas: Registro<Partida>[];
  cartoes: Registro<Cartao>[];
}) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        ["Partidas", partidas.length],
        ["Pontos no total", partidas.reduce((t, p) => t + p.dados.pontos, 0)],
        ["Cartões dominados", cartoes.filter((c) => c.dados.caixa >= 4).length],
        ["Para revisar hoje", cartoes.filter((c) => cartaoPendente(c.dados)).length],
      ].map(([rotulo, valor]) => (
        <div key={rotulo} className="cartao p-4 sm:p-4">
          <dt className="text-xs font-semibold text-tinta-suave">{rotulo}</dt>
          <dd className="font-titulo text-2xl font-extrabold tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SeletorMaterial({
  fonte,
  setFonte,
  mapas,
  resumos,
  questionarios,
}: {
  fonte: string;
  setFonte: (f: string) => void;
  mapas: Registro<MapaMental>[];
  resumos: Registro<Resumo>[];
  questionarios: Registro<Questionario>[];
}) {
  return (
    <div className="cartao flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1">
        <label htmlFor="fonte" className="rotulo">
          Jogar com
        </label>
        <select
          id="fonte"
          className="campo"
          value={fonte}
          onChange={(e) => setFonte(e.target.value)}
        >
          <option value="todos">Todos os materiais</option>
          {mapas.length > 0 && (
            <optgroup label="Mapas mentais">
              {mapas.map((m) => (
                <option key={m.id} value={`mapa:${m.id}`}>
                  {m.dados.titulo}
                </option>
              ))}
            </optgroup>
          )}
          {resumos.length > 0 && (
            <optgroup label="Resumos">
              {resumos.map((r) => (
                <option key={r.id} value={`r:${r.id}`}>
                  {r.dados.titulo}
                </option>
              ))}
            </optgroup>
          )}
          {questionarios.length > 0 && (
            <optgroup label="Questionários">
              {questionarios.map((q) => (
                <option key={q.id} value={`q:${q.id}`}>
                  {q.dados.titulo}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
    </div>
  );
}

/** Extras do cartão de Flashcards: refazer cartões antigos, criar cartões e progresso. */
export function ExtrasFlashcards({
  antigos,
  semCartoes,
  criando,
  progresso,
  iaDisponivel,
  criarCartoes,
}: {
  antigos: number;
  semCartoes: number;
  criando: boolean;
  progresso: string;
  iaDisponivel: boolean;
  criarCartoes: (refazer?: boolean) => void;
}) {
  return (
    <>
      {antigos > 0 && !criando && (
        <div className="rounded-xl border border-ambar/40 bg-ambar-claro p-3 text-sm">
          <p>
            {antigos} cartões estão no formato antigo, com termos soltos na frente em vez de
            perguntas.
          </p>
          <button
            type="button"
            className="btn-secundario mt-2 min-h-9 w-full text-sm"
            onClick={() => criarCartoes(true)}
          >
            Refazer com perguntas melhores
          </button>
        </div>
      )}
      {!antigos && semCartoes > 0 && (
        <button
          type="button"
          className="btn-secundario min-h-9 text-sm"
          onClick={() => criarCartoes()}
          disabled={criando}
        >
          {criando
            ? "Criando…"
            : `Criar cartões de ${semCartoes} ${semCartoes === 1 ? "material" : "materiais"}${iaDisponivel ? " com IA" : ""}`}
        </button>
      )}
      {progresso && (
        <p role="status" className="text-sm font-semibold text-destaque">
          {progresso}
        </p>
      )}
    </>
  );
}

export function UltimasPartidas({ ultimas }: { ultimas: Registro<Partida>[] }) {
  return (
    <section className="cartao" aria-labelledby="titulo-ultimas">
      <h2 id="titulo-ultimas" className="font-titulo text-xl font-bold">
        Últimas partidas
      </h2>
      <ul className="mt-3 divide-y divide-linha">
        {ultimas.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-white"
              style={{ background: gradienteJogo(p.dados.jogo) }}
            >
              <IconeJogo jogo={p.dados.jogo} tamanho={14} />
            </span>
            <span className="font-semibold">{JOGOS.find((j) => j.id === p.dados.jogo)?.nome}</span>
            <span className="text-tinta-suave">{p.dados.titulo}</span>
            <span className="ml-auto font-titulo font-bold text-destaque">
              {p.dados.pontos} pts
            </span>
            <span className="text-tinta-suave">
              {p.dados.acertos}/{p.dados.total} ·{" "}
              {new Date(p.dados.data).toLocaleDateString("pt-BR")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
