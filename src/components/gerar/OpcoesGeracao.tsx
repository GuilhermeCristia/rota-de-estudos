"use client";

import Link from "next/link";
import { descricaoDaIa, type AlvoGeracao, type Alvos } from "@/lib/geracao";
import { TAMANHOS } from "@/lib/resumo";
import type { Modo, TamanhoResumo } from "@/lib/tipos";
import type { Etapa } from "./useGeracao";

export function EscolhaAlvos({
  alvos,
  alternar,
}: {
  alvos: Alvos;
  alternar: (alvo: AlvoGeracao) => void;
}) {
  return (
    <fieldset>
      <legend className="rotulo">O que gerar</legend>
      <div className="grid grid-cols-1 gap-1 rounded-2xl border border-linha p-1 min-[480px]:grid-cols-3">
        {(
          [
            ["mapa", "Mapa mental"],
            ["questoes", "Questionário"],
            ["resumo", "Resumo"],
          ] as const
        ).map(([valor, rotulo]) => (
          <label
            key={valor}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-sm font-semibold transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--foco)] ${
              alvos[valor] ? "bg-destaque text-sobre-destaque" : "hover:bg-destaque-claro"
            }`}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={alvos[valor]}
              onChange={() => alternar(valor)}
            />
            <span aria-hidden="true">{alvos[valor] ? "✓" : "+"}</span>
            {rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function TamanhoDoResumo({
  tamanho,
  setTamanho,
}: {
  tamanho: TamanhoResumo;
  setTamanho: (t: TamanhoResumo) => void;
}) {
  return (
    <fieldset>
      <legend className="rotulo">Tamanho do resumo</legend>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(TAMANHOS) as TamanhoResumo[]).map((t) => (
          <label
            key={t}
            className={`cursor-pointer rounded-xl border-2 px-2 py-1.5 text-center transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--foco)] ${
              tamanho === t
                ? "border-destaque bg-destaque-claro"
                : "border-linha hover:border-destaque/50"
            }`}
          >
            <input
              type="radio"
              name="tamanho-resumo"
              className="sr-only"
              checked={tamanho === t}
              onChange={() => setTamanho(t)}
            />
            <span className="block text-sm font-bold">{TAMANHOS[t].rotulo}</span>
            <span className="block text-xs text-tinta-suave">{TAMANHOS[t].descricao}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Caixa "Usar IA" (com IA configurada e login) ou aviso da geração automática. */
export function OpcaoIa({
  iaDisponivel,
  iaExigeLogin,
  usarIa,
  setUsarIa,
  alvos,
  modo,
}: {
  iaDisponivel: boolean;
  iaExigeLogin: boolean;
  usarIa: boolean;
  setUsarIa: (v: boolean) => void;
  alvos: Alvos;
  modo?: Modo;
}) {
  if (iaExigeLogin)
    return (
      <p className="rounded-xl bg-papel p-3 text-sm text-tinta-suave">
        Geração automática pelo conteúdo do PDF (títulos e termos-chave).{" "}
        <Link href="/entrar" className="font-semibold text-destaque underline">
          Entre na sua conta
        </Link>{" "}
        para usar a IA.
      </p>
    );
  if (!iaDisponivel)
    return (
      <p className="rounded-xl bg-papel p-3 text-sm text-tinta-suave">
        Geração automática pelo conteúdo do PDF (títulos e termos-chave). Configure a IA para
        resultados mais elaborados.
      </p>
    );
  return (
    <label className="flex items-start gap-3 rounded-xl bg-destaque-claro p-3">
      <input
        type="checkbox"
        className="mt-1 h-5 w-5"
        checked={usarIa}
        onChange={(e) => setUsarIa(e.target.checked)}
      />
      <span>
        <span className="block font-semibold">Usar IA</span>
        <span className="text-sm text-tinta-suave">{descricaoDaIa(alvos, modo)}.</span>
      </span>
    </label>
  );
}

/** Erro da etapa ou resultado, com links para o que foi criado. */
export function AvisoGeracao({
  etapa,
  resultado,
  gerados,
}: {
  etapa: Etapa;
  resultado: string;
  gerados: { mapa: string | null; questoes: boolean; resumo: boolean };
}) {
  return (
    <div aria-live="polite">
      {etapa.tipo === "erro" && (
        <p className="rounded-lg bg-vermelho-claro p-3 text-sm text-vermelho">{etapa.msg}</p>
      )}
      {resultado && (
        <p className="rounded-lg bg-verde-claro p-3 text-sm text-verde">
          {resultado}{" "}
          {gerados.mapa && (
            <Link href={`/materiais?mapa=${gerados.mapa}`} className="mr-3 font-semibold underline">
              Ver o mapa
            </Link>
          )}
          {gerados.questoes && (
            <Link href="/questionarios" className="mr-3 font-semibold underline">
              Responder agora
            </Link>
          )}
          {gerados.resumo && (
            <Link href="/resumos" className="font-semibold underline">
              Ler o resumo
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
