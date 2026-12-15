"use client";

/** PDF (ou o de apoio vindo da disciplina) ou texto colado. */
export function FonteDoMaterial({
  arquivo,
  deAnexo,
  textoColado,
  aoEscolherArquivo,
  aoTrocarAnexo,
  setTextoColado,
}: {
  arquivo: File | null;
  deAnexo: string | null;
  textoColado: string;
  aoEscolherArquivo: (f: File | null) => void;
  aoTrocarAnexo: () => void;
  setTextoColado: (t: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="pdf" className="rotulo">
          Arquivo PDF
        </label>
        <input
          id="pdf"
          type="file"
          accept="application/pdf"
          className="campo file:mr-3 file:rounded-lg file:border-0 file:bg-destaque-claro file:px-3 file:py-1 file:font-semibold"
          onChange={(e) => aoEscolherArquivo(e.target.files?.[0] ?? null)}
          aria-describedby="dica-pdf"
        />
        {deAnexo && arquivo && (
          <p className="mt-2 flex items-center gap-2 rounded-xl bg-destaque-claro px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">
              Usando o material de apoio <strong>{deAnexo}</strong>
            </span>
            <button
              type="button"
              className="font-semibold text-destaque underline"
              onClick={aoTrocarAnexo}
            >
              Trocar
            </button>
          </p>
        )}
        <p id="dica-pdf" className="mt-1 text-sm text-tinta-suave">
          O PDF é lido no seu navegador. Até 80 páginas.
        </p>
      </div>
      <div>
        <label htmlFor="texto" className="rotulo">
          …ou cole o texto
        </label>
        <textarea
          id="texto"
          rows={4}
          className="campo"
          value={textoColado}
          onChange={(e) => setTextoColado(e.target.value)}
          disabled={!!arquivo}
        />
      </div>
    </div>
  );
}
