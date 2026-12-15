"use client";

import { useMemo, useState } from "react";
import { normalizarConexoes, normalizarNo, topicosParaMapa } from "@/lib/mapa";
import { adicionar, atualizar, useColecao } from "@/lib/store";
import type { ConexaoMapa, MapaMental as Mapa, Registro } from "@/lib/tipos";
import { achatar, itemVazio, montar } from "@/lib/topicos";
import { EditorConexoes } from "./mapa/EditorConexoes";
import { ImportarTopicos } from "./mapa/ImportarTopicos";
import { LinhaTopico } from "./mapa/LinhaTopico";
import { useTopicos } from "./mapa/useTopicos";
import { MapaMental } from "./MapaMental";

/*
 * Editor de mapa mental em forma de tópicos. Internamente o mapa é uma lista
 * "achatada" de itens com nível de recuo (src/lib/topicos.ts); a árvore é
 * montada para a pré-visualização e para salvar. Atalhos de teclado em useTopicos.
 */

export function EditorMapa({
  existente,
  aoFechar,
}: {
  existente?: Registro<Mapa>; // ausente = novo mapa
  aoFechar: (idSalvo?: string) => void;
}) {
  const { itens: materias } = useColecao("materia");
  const [titulo, setTitulo] = useState(existente?.dados.raiz.texto ?? "");
  const [materiaId, setMateriaId] = useState(existente?.dados.materiaId ?? "");
  const [resumo, setResumo] = useState(existente?.dados.resumo ?? "");
  const { itens, registrarCampo, mudar, inserirDepois, remover, importar, teclas } = useTopicos(
    () => (existente ? achatar(existente.dados.raiz) : [itemVazio()]),
  );
  const [conexoes, setConexoes] = useState<ConexaoMapa[]>(existente?.dados.conexoes ?? []);
  const [abertos, setAbertos] = useState<Set<string>>(new Set()); // itens com o campo de detalhe aberto
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const raiz = useMemo(() => montar(titulo, itens), [titulo, itens]);
  const textos = useMemo(
    () => [...new Set(itens.map((i) => i.texto.trim()).filter(Boolean))],
    [itens],
  );

  function importarTopicos(texto: string) {
    const mapa = topicosParaMapa(texto, titulo);
    if (!titulo.trim()) setTitulo(mapa.texto);
    importar(achatar(mapa));
  }

  function alternarAberto(id: string) {
    setAbertos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function salvar() {
    if (!titulo.trim()) {
      setErro("Dê um título (o tema central do mapa).");
      return;
    }
    const arvore = normalizarNo(raiz);
    if (!arvore?.filhos?.length) {
      setErro("Escreva pelo menos um tópico.");
      return;
    }
    setSalvando(true);
    const dados: Mapa = {
      titulo: titulo.trim(),
      materiaId: materiaId || undefined,
      origem: existente?.dados.origem ?? "manual",
      raiz: arvore,
      resumo: resumo.trim() || undefined,
      conexoes: normalizarConexoes(conexoes, arvore),
      editadoEm: new Date().toISOString(),
    };
    try {
      if (existente) {
        await atualizar("mapa", existente.id, dados);
        aoFechar(existente.id);
      } else aoFechar(await adicionar("mapa", dados));
    } catch {
      setErro("Não foi possível salvar. Tente de novo.");
      setSalvando(false);
    }
  }

  return (
    <section className="cartao space-y-5" aria-labelledby="titulo-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-editor" className="font-titulo text-xl font-bold">
          {existente ? "Editar mapa mental" : "Novo mapa mental"}
        </h2>
        <div className="flex gap-2">
          <button type="button" className="btn-secundario" onClick={() => aoFechar()}>
            Cancelar
          </button>
          <button type="button" className="btn-primario" onClick={salvar} disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar mapa"}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
        <div>
          <label htmlFor="ed-titulo" className="rotulo">
            Tema central
          </label>
          <input
            id="ed-titulo"
            className="campo"
            placeholder="Ex.: Direito Administrativo – Atos"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="ed-materia" className="rotulo">
            Matéria
          </label>
          <select
            id="ed-materia"
            className="campo"
            value={materiaId}
            onChange={(e) => setMateriaId(e.target.value)}
          >
            <option value="">Sem matéria</option>
            {materias.map((m) => (
              <option key={m.id} value={m.id}>
                {m.dados.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <ImportarTopicos aoImportar={importarTopicos} />

          <p className="text-xs text-tinta-suave">
            <kbd>Enter</kbd> novo tópico · <kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> recuar ou avançar ·{" "}
            <kbd>Alt+↑↓</kbd> mover · <kbd>Backspace</kbd> no vazio apaga
          </p>

          <ol className="space-y-1.5" aria-label="Tópicos do mapa">
            {itens.map((it, i) => (
              <LinhaTopico
                key={it.id}
                it={it}
                aberto={abertos.has(it.id)}
                alternarAberto={() => alternarAberto(it.id)}
                registrarCampo={registrarCampo(it.id)}
                mudar={(parcial) => mudar(it.id, parcial)}
                teclas={(e) => teclas(e, i)}
                adicionarSubtopico={() => inserirDepois(i, it.nivel + 1)}
                apagar={() => remover(i)}
              />
            ))}
          </ol>
          <button
            type="button"
            className="btn-secundario min-h-9 text-sm"
            onClick={() => inserirDepois(itens.length - 1, 0)}
          >
            + Ramo principal
          </button>

          <div>
            <label htmlFor="ed-resumo" className="rotulo">
              Resumo <span className="font-normal text-tinta-suave">(opcional)</span>
            </label>
            <textarea
              id="ed-resumo"
              rows={2}
              className="campo py-2"
              value={resumo}
              onChange={(e) => setResumo(e.target.value)}
            />
          </div>

          <EditorConexoes conexoes={conexoes} textos={textos} onChange={setConexoes} />
          {erro && (
            <p role="alert" className="rounded-xl bg-vermelho-claro p-3 text-sm text-vermelho">
              {erro}
            </p>
          )}
        </div>

        <div className="space-y-2 xl:sticky xl:top-24">
          <h3 className="font-bold">Pré-visualização</h3>
          <MapaMental
            raiz={raiz}
            titulo={titulo || "Mapa mental"}
            conexoes={normalizarConexoes(conexoes, raiz)}
            compacto
          />
        </div>
      </div>
    </section>
  );
}
