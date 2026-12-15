"use client";

import { useState } from "react";
import type { ConexaoMapa } from "@/lib/tipos";

/** Lista e formulário das conexões entre ramos ("X depende de Y"). */
export function EditorConexoes({
  conexoes,
  textos,
  onChange,
}: {
  conexoes: ConexaoMapa[];
  textos: string[];
  onChange: (c: ConexaoMapa[]) => void;
}) {
  const [de, setDe] = useState("");
  const [para, setPara] = useState("");
  const [rotulo, setRotulo] = useState("");
  if (textos.length < 2) return null;
  return (
    <fieldset className="space-y-2 rounded-2xl border border-linha p-3">
      <legend className="px-1 font-bold">Conexões entre ramos</legend>
      <p className="text-sm text-tinta-suave">
        Ligue ideias de ramos diferentes (ex.: &quot;depende de&quot;, &quot;contrasta com&quot;).
      </p>
      {conexoes.length > 0 && (
        <ul className="space-y-1">
          {conexoes.map((c, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">
                {c.de} <em className="text-tinta-suave">{c.rotulo}</em> {c.para}
                {(!textos.includes(c.de) || !textos.includes(c.para)) && (
                  <span className="text-vermelho"> (tópico não existe mais)</span>
                )}
              </span>
              <button
                type="button"
                className="btn-perigo min-h-8 px-2 text-sm"
                onClick={() => onChange(conexoes.filter((_, k) => k !== i))}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        <select
          className="campo min-h-10 py-1.5 text-sm"
          aria-label="De"
          value={de}
          onChange={(e) => setDe(e.target.value)}
        >
          <option value="">De…</option>
          {textos.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <input
          className="campo min-h-10 py-1.5 text-sm"
          aria-label="Relação"
          placeholder="relação"
          value={rotulo}
          onChange={(e) => setRotulo(e.target.value)}
        />
        <select
          className="campo min-h-10 py-1.5 text-sm"
          aria-label="Para"
          value={para}
          onChange={(e) => setPara(e.target.value)}
        >
          <option value="">Para…</option>
          {textos.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="btn-secundario min-h-9 text-sm"
        disabled={!de || !para || de === para}
        onClick={() => {
          onChange([...conexoes, { de, para, rotulo: rotulo.trim() || "relaciona-se com" }]);
          setDe("");
          setPara("");
          setRotulo("");
        }}
      >
        Adicionar conexão
      </button>
    </fieldset>
  );
}
