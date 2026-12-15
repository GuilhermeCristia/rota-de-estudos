"use client";

import type { KeyboardEvent } from "react";
import { TIPOS_NO } from "@/lib/mapa";
import type { TipoNo } from "@/lib/tipos";
import type { ItemTopico } from "@/lib/topicos";

/** Uma linha do editor de tópicos: texto, tipo, explicação, subtópico e apagar. */
export function LinhaTopico({
  it,
  aberto,
  alternarAberto,
  registrarCampo,
  mudar,
  teclas,
  adicionarSubtopico,
  apagar,
}: {
  it: ItemTopico;
  aberto: boolean; // campo de explicação visível
  alternarAberto: () => void;
  registrarCampo: (el: HTMLInputElement | null) => void;
  mudar: (parcial: Partial<ItemTopico>) => void;
  teclas: (e: KeyboardEvent<HTMLInputElement>) => void;
  adicionarSubtopico: () => void;
  apagar: () => void;
}) {
  const nome = it.texto || "tópico";
  return (
    <li style={{ marginLeft: `${Math.min(it.nivel, 6) * 1.25}rem` }}>
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${it.nivel === 0 ? "bg-destaque" : "bg-linha"}`}
          style={it.tipo ? { background: TIPOS_NO[it.tipo].cor } : undefined}
        />
        <input
          ref={registrarCampo}
          className={`campo min-h-10 py-1.5 ${it.nivel === 0 ? "font-bold" : ""}`}
          aria-label={`Tópico de nível ${it.nivel + 1}`}
          placeholder={it.nivel === 0 ? "Ramo principal" : "Subtópico"}
          value={it.texto}
          onChange={(e) => mudar({ texto: e.target.value })}
          onKeyDown={teclas}
        />
        <select
          className="campo min-h-10 w-auto shrink-0 px-2 py-1.5 text-sm"
          aria-label={`Tipo do tópico "${it.texto || "sem texto"}"`}
          value={it.tipo ?? ""}
          onChange={(e) => mudar({ tipo: (e.target.value || undefined) as TipoNo | undefined })}
        >
          <option value="">Tipo</option>
          {(Object.keys(TIPOS_NO) as TipoNo[]).map((t) => (
            <option key={t} value={t}>
              {TIPOS_NO[t].rotulo}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`btn-secundario min-h-10 shrink-0 px-2.5 text-sm ${it.detalhe ? "border-destaque" : ""}`}
          aria-expanded={aberto}
          aria-label={`Explicação de "${nome}"`}
          title="Explicação"
          onClick={alternarAberto}
        >
          ¶
        </button>
        <button
          type="button"
          className="btn-secundario min-h-10 shrink-0 px-2.5 text-sm"
          aria-label={`Adicionar subtópico em "${nome}"`}
          title="Adicionar subtópico"
          onClick={adicionarSubtopico}
        >
          +
        </button>
        <button
          type="button"
          className="btn-perigo min-h-10 shrink-0 px-2.5 text-sm"
          aria-label={`Apagar "${nome}"`}
          title="Apagar"
          onClick={apagar}
        >
          ✕
        </button>
      </div>
      {aberto && (
        <textarea
          rows={2}
          className="campo mt-1.5 py-2 text-sm"
          aria-label={`Explicação de "${nome}"`}
          placeholder="Explicação que aparece ao clicar no tópico"
          value={it.detalhe ?? ""}
          onChange={(e) => mudar({ detalhe: e.target.value })}
        />
      )}
    </li>
  );
}
