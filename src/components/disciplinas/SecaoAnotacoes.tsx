"use client";

import { useState, type FormEvent } from "react";
import { adicionar, atualizar, remover } from "@/lib/store";
import type { Anexo, Anotacao, Registro } from "@/lib/tipos";

type Anexos = Registro<Anexo>[];
type Anotacoes = Registro<Anotacao>[];

/** Anotações da disciplina, opcionalmente ligadas a um PDF de apoio. */
export function SecaoAnotacoes({
  materiaId,
  anotacoes,
  anexos,
}: {
  materiaId: string;
  anotacoes: Anotacoes;
  anexos: Anexos;
}) {
  const [texto, setTexto] = useState("");
  const [anexoId, setAnexoId] = useState("");
  const [editando, setEditando] = useState<string | null>(null);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    const original = anotacoes.find((n) => n.id === editando)?.dados;
    const dados: Anotacao = original
      ? {
          ...original,
          texto: texto.trim(),
          anexoId: anexoId || undefined,
          editadaEm: new Date().toISOString(),
        }
      : {
          materiaId,
          texto: texto.trim(),
          anexoId: anexoId || undefined,
          data: new Date().toISOString(),
        };
    if (editando) await atualizar("anotacao", editando, dados);
    else await adicionar("anotacao", dados);
    setTexto("");
    setAnexoId("");
    setEditando(null);
  }

  return (
    <section className="cartao space-y-4" aria-labelledby="titulo-anotacoes">
      <h2 id="titulo-anotacoes" className="font-titulo text-xl font-bold">
        Anotações
      </h2>

      <form onSubmit={salvar} className="space-y-3">
        <div>
          <label htmlFor="anotacao" className="rotulo">
            {editando ? "Editar anotação" : "Nova anotação"}
          </label>
          <textarea
            id="anotacao"
            rows={4}
            className="campo py-2.5"
            placeholder="Dúvidas para levar ao professor, resumo da aula, pontos que caem na prova…"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                e.currentTarget.form?.requestSubmit();
            }}
          />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {anexos.length > 0 && (
            <div className="min-w-0 flex-1">
              <label htmlFor="sobre" className="rotulo">
                Sobre
              </label>
              <select
                id="sobre"
                className="campo"
                value={anexoId}
                onChange={(e) => setAnexoId(e.target.value)}
              >
                <option value="">A disciplina em geral</option>
                {anexos.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.dados.nome}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button type="submit" className="btn-primario" disabled={!texto.trim()}>
            {editando ? "Salvar alterações" : "Adicionar anotação"}
          </button>
          {editando && (
            <button
              type="button"
              className="btn-secundario"
              onClick={() => {
                setEditando(null);
                setTexto("");
                setAnexoId("");
              }}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      {anotacoes.length ? (
        <ul className="space-y-3">
          {anotacoes.map((n) => {
            const pdf = anexos.find((a) => a.id === n.dados.anexoId);
            return (
              <li
                key={n.id}
                className={`rounded-2xl border p-4 ${editando === n.id ? "border-destaque" : "border-linha"}`}
              >
                <div className="flex flex-wrap items-center gap-2 text-sm text-tinta-suave">
                  <time dateTime={n.dados.data}>
                    {new Date(n.dados.data).toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                  {n.dados.editadaEm && <span>· editada</span>}
                  {pdf && (
                    <span className="etiqueta max-w-full bg-vermelho-claro text-vermelho">
                      <span className="truncate">{pdf.dados.nome}</span>
                    </span>
                  )}
                </div>
                <p className="mt-1.5 break-words whitespace-pre-wrap">{n.dados.texto}</p>
                <div className="mt-2 flex gap-1">
                  <button
                    type="button"
                    className="btn-secundario min-h-9 px-3 text-sm"
                    onClick={() => {
                      setEditando(n.id);
                      setTexto(n.dados.texto);
                      setAnexoId(n.dados.anexoId ?? "");
                      document.getElementById("anotacao")?.focus();
                    }}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn-perigo min-h-9 px-3 text-sm"
                    onClick={() => confirm("Excluir esta anotação?") && remover("anotacao", n.id)}
                  >
                    Excluir
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="subtitulo text-sm">Nenhuma anotação ainda.</p>
      )}
    </section>
  );
}
