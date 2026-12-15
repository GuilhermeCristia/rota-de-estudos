"use client";

export type VisaoMapa = "mapa" | "lista";

/** Barra de opções do mapa: mapa/lista, zoom, expandir/recolher, ajustar e exportação. */
export function BarraMapa({
  visao,
  setVisao,
  setZoom,
  ajustar,
  alternarAjustar,
  expandirTudo,
  soRamosPrincipais,
  exportar,
}: {
  visao: VisaoMapa;
  setVisao: (v: VisaoMapa) => void;
  setZoom: (f: (z: number) => number) => void;
  ajustar: boolean;
  alternarAjustar: () => void;
  expandirTudo: () => void;
  soRamosPrincipais: () => void;
  exportar?: (formato: "svg" | "png") => void; // ausente na pré-visualização compacta
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="toolbar"
      aria-label="Opções do mapa mental"
    >
      <div
        className="inline-flex rounded-xl border border-linha p-1"
        role="group"
        aria-label="Forma de visualização"
      >
        {(["mapa", "lista"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={visao === v}
            onClick={() => setVisao(v)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${visao === v ? "bg-destaque text-sobre-destaque" : ""}`}
          >
            {v === "mapa" ? "Mapa" : "Lista (leitor de tela)"}
          </button>
        ))}
      </div>
      {visao === "mapa" && (
        <>
          <button
            type="button"
            className="btn-secundario min-h-9 px-3"
            onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))}
            aria-label="Diminuir zoom"
          >
            −
          </button>
          <button
            type="button"
            className="btn-secundario min-h-9 px-3"
            onClick={() => setZoom((z) => Math.min(2, z + 0.15))}
            aria-label="Aumentar zoom"
          >
            +
          </button>
          <button
            type="button"
            className="btn-secundario min-h-9 px-3 text-sm"
            onClick={expandirTudo}
          >
            Expandir tudo
          </button>
          <button
            type="button"
            className="btn-secundario min-h-9 px-3 text-sm"
            onClick={soRamosPrincipais}
          >
            Só ramos principais
          </button>
          <button
            type="button"
            aria-pressed={ajustar}
            className={`${ajustar ? "btn-primario" : "btn-secundario"} min-h-9 px-3 text-sm`}
            onClick={alternarAjustar}
          >
            Ajustar à tela
          </button>
          {exportar && (
            <>
              <button
                type="button"
                className="btn-secundario min-h-9 px-3 text-sm"
                onClick={() => exportar("png")}
                title="Imagem nítida para enviar, colar no Word ou imprimir"
              >
                Baixar PNG
              </button>
              <button
                type="button"
                className="btn-secundario min-h-9 px-3 text-sm"
                onClick={() => exportar("svg")}
                title="Imagem vetorial: não perde qualidade com zoom"
              >
                Baixar SVG
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
