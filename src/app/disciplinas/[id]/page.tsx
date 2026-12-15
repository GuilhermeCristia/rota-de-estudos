"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState, type DragEvent, type FormEvent } from "react";
import {
  abrirAnexo,
  enviarAnexo,
  formatarTamanho,
  removerAnexo,
  TAMANHO_MAXIMO,
} from "@/lib/anexos";
import { dataCurta, diasAte, provasDaMateria, textoDias } from "@/lib/plano";
import { adicionar, atualizar, remover, useColecao, usePerfil } from "@/lib/store";
import type { Anexo, Anotacao, Registro } from "@/lib/tipos";

export default function DisciplinaPage() {
  const { id } = useParams<{ id: string }>();
  const { perfil } = usePerfil();
  const { itens: materias, carregando } = useColecao("materia");
  const { itens: todosAnexos } = useColecao("anexo");
  const { itens: todasAnotacoes } = useColecao("anotacao");
  const { itens: mapas } = useColecao("mapa");
  const { itens: questionarios } = useColecao("questionario");

  const materia = materias.find((m) => m.id === id);
  const anexos = todosAnexos.filter((a) => a.dados.materiaId === id).reverse();
  const anotacoes = todasAnotacoes
    .filter((n) => n.dados.materiaId === id)
    .sort((a, b) => b.dados.data.localeCompare(a.dados.data));
  const nMapas = mapas.filter((m) => m.dados.materiaId === id).length;
  const nQuestionarios = questionarios.filter((q) => q.dados.materiaId === id).length;

  if (carregando) return <p className="subtitulo">Carregando…</p>;
  if (!materia) {
    return (
      <div className="cartao mx-auto max-w-lg space-y-3 text-center">
        <h1 className="titulo-pagina">Disciplina não encontrada</h1>
        <p className="subtitulo">Ela pode ter sido removida.</p>
        <Link href="/plano" className="btn-primario">
          Voltar ao plano
        </Link>
      </div>
    );
  }

  const concurseiro = perfil?.modo === "concurseiro";
  const provas = provasDaMateria(materia.dados).map((p) => ({ ...p, dias: diasAte(p.data)! }));

  return (
    <div className="space-y-8">
      <header className="surgir space-y-3">
        <Link href="/plano" className="text-sm font-semibold text-destaque hover:underline">
          ← Plano de estudos
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className="h-5 w-5 shrink-0 rounded-full"
            style={{ background: materia.dados.cor }}
            aria-hidden="true"
          />
          <h1 className="titulo-pagina">{materia.dados.nome}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="etiqueta bg-destaque-claro text-destaque-forte">
            {concurseiro ? "peso" : "prioridade"} {materia.dados.peso}
          </span>
          {!concurseiro &&
            provas.map((p) => (
              <span
                key={p.data + p.nome}
                className={`etiqueta ${p.dias < 0 ? "bg-papel text-tinta-suave line-through" : p.dias <= 14 ? "bg-ambar-claro text-ambar" : "bg-papel text-tinta-suave"}`}
              >
                {p.nome || "Prova"} · {dataCurta(p.data)}
                {p.dias >= 0 && ` · ${textoDias(p.dias)}`}
                {p.dias < 0 && <span className="sr-only"> (já passou)</span>}
              </span>
            ))}
          <span className="etiqueta bg-papel text-tinta-suave">
            {nMapas} {nMapas === 1 ? "mapa mental" : "mapas mentais"} · {nQuestionarios}{" "}
            {nQuestionarios === 1 ? "questionário" : "questionários"}
          </span>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SecaoAnexos materiaId={id} anexos={anexos} />
        <SecaoAnotacoes materiaId={id} anotacoes={anotacoes} anexos={anexos} />
      </div>
    </div>
  );
}

type Anexos = Registro<Anexo>[];
type Anotacoes = Registro<Anotacao>[];

function SecaoAnexos({ materiaId, anexos }: { materiaId: string; anexos: Anexos }) {
  const campo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const [arrastando, setArrastando] = useState(false);

  async function enviar(arquivos: FileList | File[]) {
    const lista = [...arquivos];
    const novosErros: string[] = [];
    for (const [i, arquivo] of lista.entries()) {
      setEnviando(
        lista.length > 1 ? `Enviando ${i + 1} de ${lista.length}…` : `Enviando ${arquivo.name}…`,
      );
      const erro = await enviarAnexo(arquivo, materiaId);
      if (erro) novosErros.push(erro);
    }
    setEnviando(null);
    setErros(novosErros);
    if (campo.current) campo.current.value = "";
  }

  function soltar(e: DragEvent) {
    e.preventDefault();
    setArrastando(false);
    if (e.dataTransfer.files.length) enviar(e.dataTransfer.files);
  }

  async function abrir(a: Anexos[number]) {
    try {
      await abrirAnexo(a.dados);
    } catch (e) {
      setErros([e instanceof Error ? e.message : "Não foi possível abrir o arquivo."]);
    }
  }

  return (
    <section className="cartao space-y-4" aria-labelledby="titulo-anexos">
      <h2 id="titulo-anexos" className="font-titulo text-xl font-bold">
        Material de apoio
      </h2>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${arrastando ? "border-destaque bg-destaque-claro" : "border-linha"}`}
      >
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          className="mx-auto text-destaque"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 18v-6M9 15l3-3 3 3" />
        </svg>
        <p className="mt-2 font-semibold">Arraste PDFs para cá</p>
        <p className="text-sm text-tinta-suave">ou</p>
        <label className="btn-secundario mt-2 cursor-pointer has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--foco)]">
          Escolher arquivos
          <input
            ref={campo}
            type="file"
            accept="application/pdf"
            multiple
            className="sr-only"
            disabled={!!enviando}
            onChange={(e) => e.target.files?.length && enviar(e.target.files)}
          />
        </label>
        <p className="mt-2 text-xs text-tinta-suave">
          Apostilas, slides, listas. Até {formatarTamanho(TAMANHO_MAXIMO)} por arquivo.
        </p>
      </div>

      <div aria-live="polite" className="space-y-2">
        {enviando && (
          <p className="rounded-xl bg-destaque-claro p-3 text-sm font-semibold text-destaque-forte">
            {enviando}
          </p>
        )}
        {erros.map((e) => (
          <p key={e} className="rounded-xl bg-vermelho-claro p-3 text-sm text-vermelho">
            {e}
          </p>
        ))}
      </div>

      {anexos.length ? (
        <ul className="space-y-2">
          {anexos.map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-linha p-3"
            >
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-vermelho-claro text-xs font-bold text-vermelho"
                aria-hidden="true"
              >
                PDF
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold" title={a.dados.nome}>
                  {a.dados.nome}
                </span>
                <span className="text-sm text-tinta-suave">
                  {formatarTamanho(a.dados.tamanho)} ·{" "}
                  {dataCurta(a.criado_em, { day: "2-digit", month: "short" })}
                  {a.dados.local && " · só neste navegador"}
                </span>
              </span>
              <span className="flex flex-wrap gap-1">
                <button
                  type="button"
                  className="btn-secundario min-h-9 px-3 text-sm"
                  onClick={() => abrir(a)}
                >
                  Abrir<span className="sr-only"> {a.dados.nome}</span>
                </button>
                <Link href={`/gerar?anexo=${a.id}`} className="btn-secundario min-h-9 px-3 text-sm">
                  Gerar mapa e questões<span className="sr-only"> de {a.dados.nome}</span>
                </Link>
                <button
                  type="button"
                  className="btn-perigo min-h-9 px-3 text-sm"
                  onClick={() => confirm(`Remover "${a.dados.nome}"?`) && removerAnexo(a)}
                >
                  Remover<span className="sr-only"> {a.dados.nome}</span>
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="subtitulo text-sm">Nenhum PDF ainda.</p>
      )}
    </section>
  );
}

function SecaoAnotacoes({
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
