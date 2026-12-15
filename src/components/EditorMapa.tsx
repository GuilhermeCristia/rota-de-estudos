"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { normalizarConexoes, normalizarNo, TIPOS_NO, topicosParaMapa } from "@/lib/mapa";
import { adicionar, atualizar, useColecao } from "@/lib/store";
import type { ConexaoMapa, MapaMental as Mapa, NoMapa, Registro, TipoNo } from "@/lib/tipos";
import { MapaMental } from "./MapaMental";

/*
 * Editor de mapa mental em forma de tópicos. Internamente o mapa é uma lista
 * "achatada" de itens com nível de recuo (como num editor de tópicos); a árvore
 * é montada para a pré-visualização e para salvar.
 *
 * Teclado: Enter = novo tópico abaixo · Tab / Shift+Tab = recuar / avançar ·
 * Alt+↑/↓ = mover · ↑/↓ = ir ao tópico anterior/seguinte · Backspace no vazio = apagar.
 */

interface Item {
  id: string;
  nivel: number; // 0 = ramo principal
  texto: string;
  tipo?: TipoNo;
  detalhe?: string;
}

let contador = 0;
const novoId = () => `n${Date.now().toString(36)}${(contador++).toString(36)}`;

function achatar(raiz: NoMapa): Item[] {
  const itens: Item[] = [];
  const visitar = (no: NoMapa, nivel: number) => {
    itens.push({ id: novoId(), nivel, texto: no.texto, tipo: no.tipo, detalhe: no.detalhe });
    no.filhos?.forEach((f) => visitar(f, nivel + 1));
  };
  raiz.filhos?.forEach((f) => visitar(f, 0));
  return itens;
}

function montar(titulo: string, itens: Item[]): NoMapa {
  const raiz: NoMapa = { texto: titulo.trim() || "Mapa mental", filhos: [] };
  const pilha: { nivel: number; no: NoMapa }[] = [{ nivel: -1, no: raiz }];
  for (const it of itens) {
    const no: NoMapa = { texto: it.texto.trim() || "…" };
    if (it.tipo) no.tipo = it.tipo;
    if (it.detalhe?.trim()) no.detalhe = it.detalhe.trim();
    while (pilha[pilha.length - 1].nivel >= it.nivel) pilha.pop();
    (pilha[pilha.length - 1].no.filhos ??= []).push(no);
    pilha.push({ nivel: it.nivel, no });
  }
  return raiz;
}

/** Fim (exclusivo) do bloco do item i: ele e todos os seus descendentes. */
function fimDoBloco(itens: Item[], i: number) {
  let j = i + 1;
  while (j < itens.length && itens[j].nivel > itens[i].nivel) j++;
  return j;
}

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
  const [itens, setItens] = useState<Item[]>(() =>
    existente ? achatar(existente.dados.raiz) : [{ id: novoId(), nivel: 0, texto: "" }],
  );
  const [conexoes, setConexoes] = useState<ConexaoMapa[]>(existente?.dados.conexoes ?? []);
  const [abertos, setAbertos] = useState<Set<string>>(new Set()); // itens com o campo de detalhe aberto
  const [colando, setColando] = useState(false);
  const [topicos, setTopicos] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useRef(new Map<string, HTMLInputElement>());

  const raiz = useMemo(() => montar(titulo, itens), [titulo, itens]);
  const textos = useMemo(
    () => [...new Set(itens.map((i) => i.texto.trim()).filter(Boolean))],
    [itens],
  );

  const focar = (id: string) => requestAnimationFrame(() => campos.current.get(id)?.focus());

  function mudar(id: string, parcial: Partial<Item>) {
    setItens((lista) => lista.map((it) => (it.id === id ? { ...it, ...parcial } : it)));
  }

  function inserirDepois(i: number, nivel: number) {
    const novo: Item = { id: novoId(), nivel, texto: "" };
    setItens((lista) => {
      // um filho entra logo abaixo do pai; um irmão entra depois de todo o bloco do item
      const pos = nivel > lista[i].nivel ? i + 1 : fimDoBloco(lista, i);
      return [...lista.slice(0, pos), novo, ...lista.slice(pos)];
    });
    focar(novo.id);
  }

  function deslocar(i: number, delta: 1 | -1) {
    setItens((lista) => {
      const it = lista[i];
      if (delta === 1 && (i === 0 || lista[i - 1].nivel < it.nivel)) return lista; // precisa de um tópico acima no mesmo nível
      if (delta === -1 && it.nivel === 0) return lista;
      const fim = fimDoBloco(lista, i);
      return lista.map((x, k) => (k >= i && k < fim ? { ...x, nivel: x.nivel + delta } : x));
    });
  }

  function mover(i: number, direcao: 1 | -1) {
    setItens((lista) => {
      const nivel = lista[i].nivel;
      const fim = fimDoBloco(lista, i);
      if (direcao === -1) {
        let p = i - 1;
        while (p >= 0 && lista[p].nivel > nivel) p--;
        if (p < 0 || lista[p].nivel !== nivel) return lista;
        return [
          ...lista.slice(0, p),
          ...lista.slice(i, fim),
          ...lista.slice(p, i),
          ...lista.slice(fim),
        ];
      }
      if (fim >= lista.length || lista[fim].nivel !== nivel) return lista;
      const fimProx = fimDoBloco(lista, fim);
      return [
        ...lista.slice(0, i),
        ...lista.slice(fim, fimProx),
        ...lista.slice(i, fim),
        ...lista.slice(fimProx),
      ];
    });
    focar(itens[i].id);
  }

  function remover(i: number) {
    const fim = fimDoBloco(itens, i);
    if (
      fim - i > 1 &&
      !confirm(`Apagar "${itens[i].texto || "tópico"}" e seus ${fim - i - 1} subtópicos?`)
    )
      return;
    const anterior = itens[i - 1]?.id;
    setItens((lista) => {
      const resto = [...lista.slice(0, i), ...lista.slice(fim)];
      return resto.length ? resto : [{ id: novoId(), nivel: 0, texto: "" }];
    });
    if (anterior) focar(anterior);
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>, i: number) {
    const it = itens[i];
    if (e.key === "Enter") {
      e.preventDefault();
      inserirDepois(i, it.nivel);
    } else if (e.key === "Tab") {
      e.preventDefault();
      deslocar(i, e.shiftKey ? -1 : 1);
    } else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      mover(i, e.key === "ArrowUp" ? -1 : 1);
    } else if (e.key === "ArrowUp" && i > 0) {
      e.preventDefault();
      campos.current.get(itens[i - 1].id)?.focus();
    } else if (e.key === "ArrowDown" && i < itens.length - 1) {
      e.preventDefault();
      campos.current.get(itens[i + 1].id)?.focus();
    } else if (e.key === "Backspace" && !it.texto && itens.length > 1) {
      e.preventDefault();
      remover(i);
    }
  }

  function importarTopicos() {
    const mapa = topicosParaMapa(topicos, titulo);
    if (!titulo.trim()) setTitulo(mapa.texto);
    const novos = achatar(mapa);
    if (novos.length)
      setItens((lista) => (lista.length === 1 && !lista[0].texto ? novos : [...lista, ...novos]));
    setTopicos("");
    setColando(false);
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
                onClick={importarTopicos}
                disabled={!topicos.trim()}
              >
                Adicionar ao mapa
              </button>
            </div>
          )}

          <p className="text-xs text-tinta-suave">
            <kbd>Enter</kbd> novo tópico · <kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> recuar ou avançar ·{" "}
            <kbd>Alt+↑↓</kbd> mover · <kbd>Backspace</kbd> no vazio apaga
          </p>

          <ol className="space-y-1.5" aria-label="Tópicos do mapa">
            {itens.map((it, i) => (
              <li key={it.id} style={{ marginLeft: `${Math.min(it.nivel, 6) * 1.25}rem` }}>
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${it.nivel === 0 ? "bg-destaque" : "bg-linha"}`}
                    style={it.tipo ? { background: TIPOS_NO[it.tipo].cor } : undefined}
                  />
                  <input
                    ref={(el) => {
                      if (el) campos.current.set(it.id, el);
                      else campos.current.delete(it.id);
                    }}
                    className={`campo min-h-10 py-1.5 ${it.nivel === 0 ? "font-bold" : ""}`}
                    aria-label={`Tópico de nível ${it.nivel + 1}`}
                    placeholder={it.nivel === 0 ? "Ramo principal" : "Subtópico"}
                    value={it.texto}
                    onChange={(e) => mudar(it.id, { texto: e.target.value })}
                    onKeyDown={(e) => teclas(e, i)}
                  />
                  <select
                    className="campo min-h-10 w-auto shrink-0 px-2 py-1.5 text-sm"
                    aria-label={`Tipo do tópico "${it.texto || "sem texto"}"`}
                    value={it.tipo ?? ""}
                    onChange={(e) =>
                      mudar(it.id, { tipo: (e.target.value || undefined) as TipoNo | undefined })
                    }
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
                    aria-expanded={abertos.has(it.id)}
                    aria-label={`Explicação de "${it.texto || "tópico"}"`}
                    title="Explicação"
                    onClick={() =>
                      setAbertos((s) => {
                        const n = new Set(s);
                        if (n.has(it.id)) n.delete(it.id);
                        else n.add(it.id);
                        return n;
                      })
                    }
                  >
                    ¶
                  </button>
                  <button
                    type="button"
                    className="btn-secundario min-h-10 shrink-0 px-2.5 text-sm"
                    aria-label={`Adicionar subtópico em "${it.texto || "tópico"}"`}
                    title="Adicionar subtópico"
                    onClick={() => inserirDepois(i, it.nivel + 1)}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="btn-perigo min-h-10 shrink-0 px-2.5 text-sm"
                    aria-label={`Apagar "${it.texto || "tópico"}"`}
                    title="Apagar"
                    onClick={() => remover(i)}
                  >
                    ✕
                  </button>
                </div>
                {abertos.has(it.id) && (
                  <textarea
                    rows={2}
                    className="campo mt-1.5 py-2 text-sm"
                    aria-label={`Explicação de "${it.texto || "tópico"}"`}
                    placeholder="Explicação que aparece ao clicar no tópico"
                    value={it.detalhe ?? ""}
                    onChange={(e) => mudar(it.id, { detalhe: e.target.value })}
                  />
                )}
              </li>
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

function EditorConexoes({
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
