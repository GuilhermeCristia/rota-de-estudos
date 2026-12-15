import { trilha, type NoPosicionado } from "@/lib/layoutMapa";
import { TIPOS_NO } from "@/lib/mapa";

/** Painel com a explicação do tópico selecionado no mapa. */
export function DetalheNo({
  atual,
  alternar,
  fechar,
}: {
  atual: NoPosicionado;
  alternar: (caminho: string) => void;
  fechar: () => void;
}) {
  return (
    <aside
      className="cartao space-y-2 self-start p-4 sm:p-5"
      aria-live="polite"
      aria-label="Detalhe do tópico selecionado"
    >
      <p className="text-xs text-tinta-suave">{trilha(atual.pai).join(" › ") || "Tema central"}</p>
      {atual.no.tipo && (
        <span className="etiqueta text-white" style={{ background: TIPOS_NO[atual.no.tipo].cor }}>
          {TIPOS_NO[atual.no.tipo].rotulo}
        </span>
      )}
      <p className="font-titulo text-lg leading-snug font-bold">{atual.no.texto}</p>
      {atual.no.detalhe ? (
        <p className="text-sm leading-relaxed">{atual.no.detalhe}</p>
      ) : (
        <p className="text-sm text-tinta-suave">Sem explicação para este tópico.</p>
      )}
      {atual.temFilhos && (
        <button
          type="button"
          className="btn-secundario min-h-9 w-full text-sm"
          onClick={() => alternar(atual.caminho)}
        >
          {atual.recolhido ? "Mostrar subtópicos" : "Recolher subtópicos"}
        </button>
      )}
      <button
        type="button"
        className="w-full text-sm font-semibold text-destaque underline"
        onClick={fechar}
      >
        Fechar
      </button>
    </aside>
  );
}
