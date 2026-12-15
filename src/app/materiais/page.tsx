"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EditorMapa } from "@/components/EditorMapa";
import { MapaMental } from "@/components/MapaMental";
import { contarNos } from "@/lib/mapa";
import { remover, useColecao } from "@/lib/store";
import type { MapaMental as Mapa, Registro } from "@/lib/tipos";

export default function MateriaisPage() {
  const { itens: mapas, carregando } = useColecao("mapa");
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [editando, setEditando] = useState<Registro<Mapa> | "novo" | null>(null);

  // Vindo de Gerar: /materiais?mapa=<id> já abre o mapa recém-criado
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("mapa");
    if (id) setSelecionado(id);
  }, []);

  useEffect(() => {
    if (!selecionado && mapas.length) setSelecionado(mapas[mapas.length - 1].id);
  }, [mapas, selecionado]);

  const mapaAtual = mapas.find((m) => m.id === selecionado);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titulo-pagina">Mapas mentais</h1>
          <p className="subtitulo mt-1">Gerados a partir dos seus PDFs ou criados por você.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/gerar" className="btn-primario">
            Gerar de um PDF
          </Link>
          <button type="button" className="btn-secundario" onClick={() => setEditando("novo")}>
            Criar do zero
          </button>
        </div>
      </header>

      {editando ? (
        <EditorMapa
          key={editando === "novo" ? "novo" : editando.id}
          existente={editando === "novo" ? undefined : editando}
          aoFechar={(id) => {
            setEditando(null);
            if (id) setSelecionado(id);
          }}
        />
      ) : !carregando && !mapas.length ? (
        <div className="cartao space-y-3 text-center">
          <p className="font-titulo text-xl font-bold">Nenhum mapa ainda</p>
          <p className="subtitulo mx-auto max-w-lg">
            Gere um mapa a partir de um PDF ou crie o seu do zero, com os tópicos que quiser.
          </p>
          <Link href="/gerar" className="btn-primario">
            Gerar um mapa
          </Link>
        </div>
      ) : (
        <section aria-label="Meus mapas" className="space-y-4">
          <ul className="flex flex-wrap gap-2">
            {[...mapas].reverse().map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={selecionado === m.id}
                  onClick={() => setSelecionado(m.id)}
                  className={
                    selecionado === m.id
                      ? "btn-primario min-h-9 text-sm"
                      : "btn-secundario min-h-9 text-sm"
                  }
                >
                  {m.dados.titulo}
                  {m.dados.origem !== "local" && (
                    <span className="text-xs opacity-80">
                      · {m.dados.origem === "ia" ? "IA" : "seu"}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {mapaAtual && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">{mapaAtual.dados.titulo}</h2>
                  <p className="text-sm text-tinta-suave">
                    {contarNos(mapaAtual.dados.raiz) - 1} tópicos
                    {mapaAtual.dados.editadoEm &&
                      ` · editado em ${new Date(mapaAtual.dados.editadoEm).toLocaleDateString("pt-BR")}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn-secundario min-h-9 text-sm"
                    onClick={() => setEditando(mapaAtual)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn-perigo min-h-9 text-sm"
                    onClick={() => {
                      if (confirm("Apagar este mapa mental?")) {
                        remover("mapa", mapaAtual.id);
                        setSelecionado(null);
                      }
                    }}
                  >
                    Apagar
                  </button>
                </div>
              </div>
              <MapaMental
                key={mapaAtual.id + (mapaAtual.dados.editadoEm ?? "")}
                raiz={mapaAtual.dados.raiz}
                titulo={mapaAtual.dados.titulo}
                resumo={mapaAtual.dados.resumo}
                conexoes={mapaAtual.dados.conexoes}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
