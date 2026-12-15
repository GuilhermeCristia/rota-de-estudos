import { TIPOS_NO } from "@/lib/mapa";
import type { ConexaoMapa, NoMapa, TipoNo } from "@/lib/tipos";

/** Legenda dos tipos de nó presentes (e da linha tracejada, se houver conexões). */
export function LegendaMapa({ tipos, comConexoes }: { tipos: TipoNo[]; comConexoes: boolean }) {
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-suave"
      aria-label="Legenda dos tipos de nó"
    >
      {tipos.map((t) => (
        <li key={t} className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: TIPOS_NO[t].cor }}
            aria-hidden="true"
          />
          {TIPOS_NO[t].rotulo}
        </li>
      ))}
      {comConexoes && (
        <li className="flex items-center gap-1.5">
          <svg width="18" height="6" aria-hidden="true">
            <line
              x1="0"
              y1="3"
              x2="18"
              y2="3"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          </svg>
          Conexão entre ramos
        </li>
      )}
    </ul>
  );
}

/** Visualização em lista (acessível a leitores de tela), com as conexões no fim. */
export function VisaoLista({ raiz, conexoes }: { raiz: NoMapa; conexoes: ConexaoMapa[] }) {
  return (
    <div className="cartao">
      <ListaMapa no={raiz} nivel={1} />
      {conexoes.length > 0 && (
        <div className="mt-4 border-t border-linha pt-3">
          <p className="font-bold">Conexões entre ramos</p>
          <ul className="mt-1 list-disc space-y-1 pl-6">
            {conexoes.map((c, i) => (
              <li key={i}>
                {c.de} <em>{c.rotulo}</em> {c.para}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Selo({ tipo }: { tipo?: TipoNo }) {
  if (!tipo) return null;
  return (
    <span
      className="etiqueta ml-2 px-2 py-0 align-middle text-[0.7rem] text-white"
      style={{ background: TIPOS_NO[tipo].cor }}
    >
      {TIPOS_NO[tipo].rotulo}
    </span>
  );
}

function ListaMapa({ no, nivel }: { no: NoMapa; nivel: number }) {
  const detalhe = no.detalhe && (
    <span className="mt-0.5 block text-sm text-tinta-suave">{no.detalhe}</span>
  );
  if (nivel === 1) {
    return (
      <div>
        <p className="font-titulo text-xl font-semibold">{no.texto}</p>
        {no.filhos?.length ? (
          <ul className="mt-3 space-y-3">
            {no.filhos.map((f, i) => (
              <li key={i}>
                <ListaMapa no={f} nivel={2} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }
  return (
    <div className={nivel === 2 ? "border-l-4 border-destaque pl-3" : ""}>
      <span className={nivel === 2 ? "font-bold" : ""}>{no.texto}</span>
      <Selo tipo={no.tipo} />
      {detalhe}
      {no.filhos?.length ? (
        <ul className="mt-1 list-disc space-y-1 pl-6">
          {no.filhos.map((f, i) => (
            <li key={i}>
              <ListaMapa no={f} nivel={nivel + 1} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
