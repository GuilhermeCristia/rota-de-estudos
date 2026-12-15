"use client";

import { useState } from "react";

/** Cabeçalho "Tópicos" com o painel para colar uma lista de tópicos recuada. */
export function ImportarTopicos({ aoImportar }: { aoImportar: (texto: string) => void }) {
  const [colando, setColando] = useState(false);
  const [topicos, setTopicos] = useState("");

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Tópicos</h3>
        <button
          type="button"
          className="text-sm font-semibold text-destaque underline"
          onClick={() => setColando((v) => !v)}
          aria-expanded={colando}
        >
          {colando ? "Fechar importação" : "Colar lista de tópicos"}
        </button>
      </div>

      {colando && (
        <div className="space-y-2 rounded-2xl bg-papel p-3">
          <label htmlFor="ed-colar" className="rotulo">
            Um tópico por linha; o recuo (espaços ou Tab) define o nível. Use &quot;tópico |
            explicação&quot; para incluir o detalhe.
          </label>
          <textarea
            id="ed-colar"
            rows={6}
            className="campo py-2 font-mono text-sm"
            placeholder={
              "Atos administrativos\n  Atributos\n    Presunção de legitimidade | vale até prova em contrário\n    Imperatividade\n  Elementos\n    Competência"
            }
            value={topicos}
            onChange={(e) => setTopicos(e.target.value)}
          />
          <button
            type="button"
            className="btn-secundario min-h-9 text-sm"
            onClick={() => {
              aoImportar(topicos);
              setTopicos("");
              setColando(false);
            }}
            disabled={!topicos.trim()}
          >
            Adicionar ao mapa
          </button>
        </div>
      )}
    </>
  );
}
