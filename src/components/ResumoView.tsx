"use client";

import { useState } from "react";
import { minutosDeLeitura, resumoParaHtml, resumoParaMarkdown, TAMANHOS } from "@/lib/resumo";
import type { Resumo } from "@/lib/tipos";

function nomeArquivo(titulo: string) {
  return titulo.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "resumo";
}

/** Abre a versão para impressão (sempre clara) e o diálogo do navegador, onde dá para "Salvar como PDF". */
function imprimir(r: Resumo) {
  const janela = window.open("", "_blank");
  if (!janela) return false;
  janela.document.write(resumoParaHtml(r));
  janela.document.close();
  janela.focus();
  setTimeout(() => janela.print(), 300);
  return true;
}

function baixarMarkdown(r: Resumo) {
  const url = URL.createObjectURL(
    new Blob([resumoParaMarkdown(r)], { type: "text/markdown;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nomeArquivo(r.titulo)}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ResumoView({
  resumo: r,
  data,
  aoApagar,
}: {
  resumo: Resumo;
  data?: string;
  aoApagar?: () => void;
}) {
  const [aviso, setAviso] = useState("");
  const avisar = (t: string) => {
    setAviso(t);
    setTimeout(() => setAviso(""), 2500);
  };

  return (
    <article className="cartao space-y-6" aria-labelledby="titulo-resumo">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2
            id="titulo-resumo"
            className="font-titulo text-2xl font-bold tracking-tight sm:text-3xl"
          >
            {r.titulo}
          </h2>
          <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Exportar resumo">
            <button
              type="button"
              className="btn-primario min-h-10 text-sm"
              onClick={() =>
                imprimir(r) || avisar("Permita pop-ups deste site para salvar em PDF.")
              }
            >
              Salvar em PDF
            </button>
            <button
              type="button"
              className="btn-secundario min-h-10 text-sm"
              onClick={() => baixarMarkdown(r)}
            >
              Baixar .md
            </button>
            <button
              type="button"
              className="btn-secundario min-h-10 text-sm"
              onClick={() =>
                navigator.clipboard.writeText(resumoParaMarkdown(r)).then(
                  () => avisar("Resumo copiado."),
                  () => avisar("Não foi possível copiar."),
                )
              }
            >
              Copiar texto
            </button>
            {aoApagar && (
              <button type="button" className="btn-perigo min-h-10 text-sm" onClick={aoApagar}>
                Apagar
              </button>
            )}
          </div>
        </div>
        <p className="flex flex-wrap gap-2 text-sm">
          <span className="etiqueta bg-destaque-claro text-destaque-forte">
            Resumo {TAMANHOS[r.tamanho].rotulo.toLowerCase()}
          </span>
          <span className="etiqueta bg-papel text-tinta-suave">
            {r.origem === "ia" ? "Gerado com IA" : "Gerado automaticamente"}
          </span>
          <span className="etiqueta bg-papel text-tinta-suave">
            {minutosDeLeitura(r)} min de leitura
          </span>
          {data && (
            <span className="etiqueta bg-papel text-tinta-suave">
              {new Date(data).toLocaleDateString("pt-BR")}
            </span>
          )}
        </p>
        <p
          role="status"
          className={aviso ? "rounded-xl bg-verde-claro px-3 py-2 text-sm text-verde" : "sr-only"}
        >
          {aviso}
        </p>
      </header>

      {r.visaoGeral && (
        <section
          aria-label="Visão geral"
          className="rounded-2xl border-l-4 border-destaque bg-destaque-claro px-5 py-4"
        >
          <p className="sobrelinha mb-1">Visão geral</p>
          <p className="leading-relaxed">{r.visaoGeral}</p>
        </section>
      )}

      {r.secoes.length > 3 && (
        <nav aria-label="Seções do resumo" className="rounded-2xl border border-linha p-4">
          <p className="mb-2 text-sm font-bold">Neste resumo</p>
          <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {r.secoes.map((s, i) => (
              <li key={i}>
                <a href={`#secao-${i}`} className="text-destaque hover:underline">
                  {i + 1}. {s.titulo}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="space-y-6">
        {r.secoes.map((s, i) => (
          <section
            key={i}
            id={`secao-${i}`}
            className="scroll-mt-28"
            aria-labelledby={`t-secao-${i}`}
          >
            <h3
              id={`t-secao-${i}`}
              className="flex items-center gap-3 font-titulo text-xl font-bold"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-destaque text-sm text-sobre-destaque">
                {i + 1}
              </span>
              {s.titulo}
            </h3>
            {s.destaque && (
              <p className="mt-3 border-l-4 border-ambar pl-4 leading-relaxed font-semibold">
                {s.destaque}
              </p>
            )}
            <ul className="mt-3 space-y-2 pl-1">
              {s.pontos.map((p, j) => (
                <li key={j} className="flex gap-3 leading-relaxed">
                  <span
                    aria-hidden="true"
                    className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-destaque"
                  />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {r.conceitos.length > 0 && (
        <section aria-labelledby="t-conceitos">
          <h3 id="t-conceitos" className="font-titulo text-xl font-bold">
            Conceitos-chave
          </h3>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            {r.conceitos.map((c) => (
              <div key={c.termo} className="rounded-2xl border border-linha bg-papel p-3">
                <dt className="font-bold">{c.termo}</dt>
                <dd className="mt-0.5 text-sm text-tinta-suave">{c.definicao}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {r.atencao.length > 0 && (
        <section
          aria-labelledby="t-atencao"
          className="rounded-2xl border border-vermelho/30 bg-vermelho-claro p-4"
        >
          <h3
            id="t-atencao"
            className="flex items-center gap-2 font-titulo text-lg font-bold text-vermelho"
          >
            <span aria-hidden="true">⚠</span> Atenção
          </h3>
          <ul className="mt-2 space-y-1.5">
            {r.atencao.map((a, i) => (
              <li key={i} className="leading-relaxed">
                {a}
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.revisao.length > 0 && (
        <section aria-labelledby="t-revisao">
          <h3 id="t-revisao" className="font-titulo text-xl font-bold">
            Para revisar
          </h3>
          <p className="text-sm text-tinta-suave">Tente responder sem olhar o material.</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-6">
            {r.revisao.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ol>
        </section>
      )}

      <p className="border-t border-linha pt-4 text-xs text-tinta-suave">
        Resumo gerado a partir do seu material{r.origem === "ia" ? " com IA" : ""}. Confira os
        pontos importantes com o original.
      </p>
    </article>
  );
}
