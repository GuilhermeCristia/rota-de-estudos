"use client";

import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import {
  abrirAnexo,
  enviarAnexo,
  formatarTamanho,
  removerAnexo,
  TAMANHO_MAXIMO,
} from "@/lib/anexos";
import { dataCurta } from "@/lib/plano";
import type { Anexo, Registro } from "@/lib/tipos";

type Anexos = Registro<Anexo>[];

/** PDFs de apoio da disciplina: enviar (clique ou arrastar), abrir, gerar material e remover. */
export function SecaoAnexos({ materiaId, anexos }: { materiaId: string; anexos: Anexos }) {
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
