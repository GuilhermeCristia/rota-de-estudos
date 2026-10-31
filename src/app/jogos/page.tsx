"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ResultadoJogo } from "@/components/jogos/comum";
import { Flashcards } from "@/components/jogos/Flashcards";
import { LigueOsPares } from "@/components/jogos/LigueOsPares";
import { MonteOMapa } from "@/components/jogos/MonteOMapa";
import { Relampago } from "@/components/jogos/Relampago";
import {
  afirmacoesDisponiveis,
  cartaoPendente,
  cartoesDoMapa,
  cartoesDoQuestionario,
  montagemDoMapa,
  novoCartao,
  paresDisponiveis,
} from "@/lib/jogos";
import { adicionar, useColecao } from "@/lib/store";
import type { Cartao, Jogo, Registro } from "@/lib/tipos";

const JOGOS: { id: Jogo; nome: string; descricao: string; tecnica: string; icone: string }[] = [
  {
    id: "pares",
    nome: "Ligue os pares",
    descricao: "Ligue cada conceito à sua definição, contra o relógio.",
    tecnica: "Recordação ativa",
    icone: "M8 7h8M8 12h5M8 17h8M3 7h.01M3 12h.01M3 17h.01M19 12l2 2-2 2",
  },
  {
    id: "relampago",
    nome: "Certo ou Errado relâmpago",
    descricao: "60 segundos de afirmações; acertos seguidos multiplicam os pontos.",
    tecnica: "Prática de recuperação",
    icone: "M13 2L4 14h7l-1 8 9-12h-7z",
  },
  {
    id: "montar",
    nome: "Monte o mapa",
    descricao: "Encaixe os subtópicos embaralhados nos ramos certos do mapa.",
    tecnica: "Organização do conhecimento",
    icone: "M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z",
  },
  {
    id: "flashcards",
    nome: "Flashcards",
    descricao: "Revise na hora certa: cada cartão volta em 1, 3, 7, 15 ou 30 dias.",
    tecnica: "Repetição espaçada",
    icone: "M4 6h12v12H4zM8 3h12v12",
  },
];

export default function JogosPage() {
  const { itens: mapas, carregando: carregandoMapas } = useColecao("mapa");
  const { itens: questionarios } = useColecao("questionario");
  const { itens: partidas } = useColecao("partida");
  const { itens: cartoes } = useColecao("cartao");
  const [fonte, setFonte] = useState("todos"); // "todos" | "mapa:<id>" | "q:<id>"
  // `sessao`: cartões congelados no início da revisão (os pendentes mudam a cada resposta)
  const [jogando, setJogando] = useState<{ jogo: Jogo; rodada: number; sessao?: Registro<Cartao>[] } | null>(null);
  const [criando, setCriando] = useState(false);
  const [aviso, setAviso] = useState("");

  const selecao = useMemo(() => {
    const [tipo, id] = fonte.split(":");
    const ms = tipo === "todos" ? mapas : tipo === "mapa" ? mapas.filter((m) => m.id === id) : [];
    const qs = tipo === "todos" ? questionarios : tipo === "q" ? questionarios.filter((q) => q.id === id) : [];
    const titulo = tipo === "todos" ? "Todos os materiais" : (ms[0]?.dados.titulo ?? qs[0]?.dados.titulo ?? "Material");
    const materiaId = ms[0]?.dados.materiaId ?? qs[0]?.dados.materiaId;
    return { ms, qs, titulo, materiaId: tipo === "todos" ? undefined : materiaId, ids: new Set([...ms, ...qs].map((x) => x.id)) };
  }, [fonte, mapas, questionarios]);

  const semente = useMemo(() => Date.now() % 100000, [jogando]); // nova ordem a cada rodada
  const pares = useMemo(() => paresDisponiveis(selecao.ms.map((m) => m.dados), selecao.qs.map((q) => q.dados)), [selecao]);
  const afirmacoes = useMemo(
    () => afirmacoesDisponiveis(selecao.ms.map((m) => m.dados), selecao.qs.map((q) => q.dados), semente),
    [selecao, semente]
  );
  const montagem = useMemo(() => {
    const validas = selecao.ms.map((m) => montagemDoMapa(m.dados, semente)).filter((x) => x !== null);
    return validas.length ? validas[semente % validas.length] : null;
  }, [selecao, semente]);
  const cartoesFonte = cartoes.filter((c) => fonte === "todos" || selecao.ids.has(c.dados.origem));
  const pendentes = cartoesFonte.filter((c) => cartaoPendente(c.dados));

  // cartões que ainda não existem para o material escolhido
  const novos = useMemo(() => {
    const existentes = new Set(cartoes.map((c) => `${c.dados.origem}|${c.dados.frente}`));
    return [
      ...selecao.ms.flatMap((m) => cartoesDoMapa(m.dados).map((c) => ({ c, origem: m.id, materiaId: m.dados.materiaId }))),
      ...selecao.qs.flatMap((q) => cartoesDoQuestionario(q.dados).map((c) => ({ c, origem: q.id, materiaId: q.dados.materiaId }))),
    ].filter((x) => !existentes.has(`${x.origem}|${x.c.frente}`));
  }, [selecao, cartoes]);

  const recorde = (jogo: Jogo) => Math.max(0, ...partidas.filter((p) => p.dados.jogo === jogo).map((p) => p.dados.pontos));

  const disponivel: Record<Jogo, { ok: boolean; texto: string }> = {
    pares: { ok: pares.length >= 4, texto: pares.length >= 4 ? `${pares.length} pares disponíveis` : "Precisa de 4+ conceitos com definição" },
    relampago: {
      ok: afirmacoes.length >= 5,
      texto: afirmacoes.length >= 5 ? `${afirmacoes.length} afirmações` : "Precisa de questões Certo/Errado ou mapas com explicações",
    },
    montar: { ok: !!montagem, texto: montagem ? `${montagem.itens.length} subtópicos em ${montagem.ramos.length} ramos` : "Precisa de um mapa com 2+ ramos" },
    flashcards: {
      ok: pendentes.length > 0,
      texto: pendentes.length ? `${pendentes.length} para revisar hoje` : cartoesFonte.length ? "Tudo revisado por hoje" : "Crie os cartões abaixo",
    },
  };

  async function criarCartoes() {
    setCriando(true);
    for (const n of novos) await adicionar("cartao", novoCartao(n.c, n.origem, n.materiaId));
    setCriando(false);
    setAviso(`${novos.length} cartões criados. Eles já estão disponíveis para revisar.`);
  }

  async function salvar(jogo: Jogo, r: ResultadoJogo) {
    await adicionar("partida", { jogo, titulo: selecao.titulo, materiaId: selecao.materiaId, ...r, data: new Date().toISOString() });
  }

  if (jogando) {
    const comum = {
      recorde: recorde(jogando.jogo),
      aoTerminar: (r: ResultadoJogo) => salvar(jogando.jogo, r),
      aoRepetir: () =>
        jogando.jogo === "flashcards" && !pendentes.length
          ? setJogando(null) // nada mais para revisar hoje
          : setJogando({ jogo: jogando.jogo, rodada: jogando.rodada + 1, sessao: pendentes }),
      aoSair: () => setJogando(null),
    };
    const chave = `${jogando.jogo}-${jogando.rodada}`;
    return (
      <div className="mx-auto max-w-4xl">
        {jogando.jogo === "pares" && <LigueOsPares key={chave} pares={pares} semente={semente} {...comum} />}
        {jogando.jogo === "relampago" && <Relampago key={chave} afirmacoes={afirmacoes} semente={semente} {...comum} />}
        {jogando.jogo === "montar" && montagem && <MonteOMapa key={chave} montagem={montagem} {...comum} />}
        {jogando.jogo === "flashcards" && jogando.sessao && <Flashcards key={chave} cartoes={jogando.sessao} {...comum} />}
      </div>
    );
  }

  const semMaterial = !carregandoMapas && !mapas.length && !questionarios.length;
  const ultimas = [...partidas].sort((a, b) => b.dados.data.localeCompare(a.dados.data)).slice(0, 5);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Mini games</h1>
        <p className="subtitulo mt-1">Jogos feitos com os seus mapas e questionários. Os acertos contam para o seu índice de evolução.</p>
      </header>

      {semMaterial ? (
        <div className="cartao space-y-3 text-center">
          <p className="font-titulo text-xl font-bold">Nenhum material ainda</p>
          <p className="subtitulo">Gere um mapa mental ou um questionário a partir de um PDF, ou crie um mapa do zero. Os jogos usam esse conteúdo.</p>
          <Link href="/materiais" className="btn-primario">
            Ir para Mapas mentais
          </Link>
        </div>
      ) : (
        <>
          <div className="cartao flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="fonte" className="rotulo">
                Jogar com
              </label>
              <select id="fonte" className="campo" value={fonte} onChange={(e) => setFonte(e.target.value)}>
                <option value="todos">Todos os materiais</option>
                {mapas.length > 0 && (
                  <optgroup label="Mapas mentais">
                    {mapas.map((m) => (
                      <option key={m.id} value={`mapa:${m.id}`}>
                        {m.dados.titulo}
                      </option>
                    ))}
                  </optgroup>
                )}
                {questionarios.length > 0 && (
                  <optgroup label="Questionários">
                    {questionarios.map((q) => (
                      <option key={q.id} value={`q:${q.id}`}>
                        {q.dados.titulo}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          <ul className="grid gap-4 sm:grid-cols-2">
            {JOGOS.map((j) => {
              const d = disponivel[j.id];
              const rec = recorde(j.id);
              return (
                <li key={j.id} className={`cartao flex flex-col gap-3 ${d.ok ? "" : "opacity-80"}`}>
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-destaque-claro text-destaque">
                      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d={j.icone} />
                      </svg>
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-titulo text-lg font-bold leading-tight">{j.nome}</h2>
                      <p className="sobrelinha mt-0.5 text-[0.65rem]">{j.tecnica}</p>
                    </div>
                    {rec > 0 && (
                      <span className="etiqueta ml-auto shrink-0 bg-ambar-claro text-ambar" title="Seu recorde">
                        ★ {rec}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-tinta-suave">{j.descricao}</p>
                  <p className={`text-sm font-semibold ${d.ok ? "text-verde" : "text-tinta-suave"}`}>{d.texto}</p>
                  {j.id === "flashcards" && novos.length > 0 && (
                    <button type="button" className="btn-secundario min-h-9 text-sm" onClick={criarCartoes} disabled={criando}>
                      {criando ? "Criando…" : `Criar ${novos.length} cartões deste material`}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-primario mt-auto"
                    disabled={!d.ok}
                    onClick={() => {
                      setAviso("");
                      setJogando({ jogo: j.id, rodada: 0, sessao: j.id === "flashcards" ? pendentes : undefined });
                    }}
                  >
                    {j.id === "flashcards" ? "Revisar" : "Jogar"}
                    <span className="sr-only"> {j.nome}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p aria-live="polite" className={aviso ? "rounded-xl bg-verde-claro p-3 text-sm text-verde" : "sr-only"}>
            {aviso}
          </p>

          {ultimas.length > 0 && (
            <section className="cartao" aria-labelledby="titulo-ultimas">
              <h2 id="titulo-ultimas" className="font-titulo text-xl font-bold">
                Últimas partidas
              </h2>
              <ul className="mt-3 divide-y divide-linha">
                {ultimas.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                    <span className="font-semibold">{JOGOS.find((j) => j.id === p.dados.jogo)?.nome}</span>
                    <span className="text-tinta-suave">{p.dados.titulo}</span>
                    <span className="ml-auto font-titulo font-bold text-destaque">{p.dados.pontos} pts</span>
                    <span className="text-tinta-suave">
                      {p.dados.acertos}/{p.dados.total} · {new Date(p.dados.data).toLocaleDateString("pt-BR")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
