"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  estrelas,
  gradienteJogo,
  IconeJogo,
  IDENTIDADE,
  type ResultadoJogo,
} from "@/components/jogos/comum";
import { Flashcards } from "@/components/jogos/Flashcards";
import { LigueOsPares } from "@/components/jogos/LigueOsPares";
import { MonteOMapa } from "@/components/jogos/MonteOMapa";
import { SpritePixel } from "@/components/jogos/pixel/comum";
import { Corrida } from "@/components/jogos/pixel/Corrida";
import { Defesa } from "@/components/jogos/pixel/Defesa";
import { Horta } from "@/components/jogos/pixel/Horta";
import { Masmorra } from "@/components/jogos/pixel/Masmorra";
import { Relampago } from "@/components/jogos/Relampago";
import {
  afirmacoesDisponiveis,
  cartaoPendente,
  cartoesDoMapa,
  cartoesDoQuestionario,
  cartoesDoResumo,
  materialParaCartoes,
  VERSAO_CARTOES,
  type BaseCartao,
  type FonteMaterial,
  montagemDoMapa,
  novoCartao,
  paresDisponiveis,
  perguntasDisponiveis,
} from "@/lib/jogos";
import { BIBLIOTECARIA, ESQUELETO, HEROI_LADO, PLANTAS, type Sprite } from "@/lib/sprites";
import { adicionar, remover, useColecao, usePerfil } from "@/lib/store";
import type { Cartao, Jogo, Registro } from "@/lib/tipos";

const JOGOS: { id: Jogo; nome: string; descricao: string; tecnica: string; sprite?: Sprite }[] = [
  {
    id: "masmorra",
    nome: "Masmorra do Saber",
    descricao:
      "Explore 3 andares por turnos: cada monstro é uma pergunta, e a Prova Viva espera no fim.",
    tecnica: "Prática de recuperação",
    sprite: ESQUELETO[0],
  },
  {
    id: "corrida",
    nome: "Corrida das Certas",
    descricao: "Leia a afirmação e corra para o portal Certo ou Errado antes de ele chegar.",
    tecnica: "Julgamento rápido",
    sprite: HEROI_LADO[0],
  },
  {
    id: "defesa",
    nome: "Defesa da Biblioteca",
    descricao:
      "Reconheça o conceito pela definição e lance magias nas pragas que comem seus livros.",
    tecnica: "Recordação ativa",
    sprite: BIBLIOTECARIA[0],
  },
  {
    id: "horta",
    nome: "Horta da Memória",
    descricao: "Cada flashcard é uma planta: revise no dia certo para regar e ver a horta florir.",
    tecnica: "Repetição espaçada",
    sprite: PLANTAS[5],
  },
  {
    id: "pares",
    nome: "Ligue os pares",
    descricao: "Ligue cada conceito à sua definição, contra o relógio.",
    tecnica: "Recordação ativa",
  },
  {
    id: "relampago",
    nome: "Certo ou Errado relâmpago",
    descricao: "60 segundos de afirmações; acertos seguidos multiplicam os pontos.",
    tecnica: "Prática de recuperação",
  },
  {
    id: "montar",
    nome: "Monte o mapa",
    descricao: "Encaixe os subtópicos embaralhados nos ramos certos do mapa.",
    tecnica: "Organização do conhecimento",
  },
  {
    id: "flashcards",
    nome: "Flashcards",
    descricao: "Revise na hora certa: cada cartão volta em 1, 3, 7, 15 ou 30 dias.",
    tecnica: "Repetição espaçada",
  },
];

/* Abrem em tela cheia: o cabeçalho flutuante cobriria a tela do jogo no celular. */
const JOGOS_PIXEL: Jogo[] = ["masmorra", "corrida", "defesa", "horta"];

export default function JogosPage() {
  const { itens: mapas, carregando: carregandoMapas } = useColecao("mapa");
  const { itens: questionarios } = useColecao("questionario");
  const { itens: partidas } = useColecao("partida");
  const { itens: cartoes } = useColecao("cartao");
  const { itens: resumos } = useColecao("resumo");
  const [fonte, setFonte] = useState("todos"); // "todos" | "mapa:<id>" | "q:<id>" | "r:<id>"
  // `sessao`: cartões congelados no início da revisão (os pendentes mudam a cada resposta)
  // `recordeAntes`: salvar a partida muda o recorde, e o resultado precisa comparar com o anterior
  const [jogando, setJogando] = useState<{
    jogo: Jogo;
    rodada: number;
    recordeAntes: number;
    sessao?: Registro<Cartao>[];
  } | null>(null);
  const [criando, setCriando] = useState(false);
  const [progresso, setProgresso] = useState("");
  const [iaDisponivel, setIaDisponivel] = useState(false);
  const { perfil } = usePerfil();
  const telaCheia = !!jogando && JOGOS_PIXEL.includes(jogando.jogo);
  useEffect(() => {
    if (!telaCheia) return;
    // a página de trás não rola junto com o jogo
    const html = document.documentElement;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = "";
    };
  }, [telaCheia]);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setIaDisponivel(Boolean(d.ia)))
      .catch(() => setIaDisponivel(false));
  }, []);
  const [aviso, setAviso] = useState("");

  const selecao = useMemo(() => {
    const [tipo, id] = fonte.split(":");
    const ms = tipo === "todos" ? mapas : tipo === "mapa" ? mapas.filter((m) => m.id === id) : [];
    const qs =
      tipo === "todos"
        ? questionarios
        : tipo === "q"
          ? questionarios.filter((q) => q.id === id)
          : [];
    const rs = tipo === "todos" ? resumos : tipo === "r" ? resumos.filter((r) => r.id === id) : [];
    const titulo =
      tipo === "todos"
        ? "Todos os materiais"
        : (ms[0]?.dados.titulo ?? qs[0]?.dados.titulo ?? rs[0]?.dados.titulo ?? "Material");
    const materiaId = ms[0]?.dados.materiaId ?? qs[0]?.dados.materiaId ?? rs[0]?.dados.materiaId;
    return {
      ms,
      qs,
      rs,
      titulo,
      materiaId: tipo === "todos" ? undefined : materiaId,
      ids: new Set([...ms, ...qs, ...rs].map((x) => x.id)),
    };
  }, [fonte, mapas, questionarios, resumos]);

  // Nova ordem a cada rodada: `jogando` está nas dependências de propósito, só para recalcular.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const semente = useMemo(() => Date.now() % 100000, [jogando]);
  const pares = useMemo(
    () =>
      paresDisponiveis(
        selecao.ms.map((m) => m.dados),
        selecao.qs.map((q) => q.dados),
        selecao.rs.map((r) => r.dados),
      ),
    [selecao],
  );
  const afirmacoes = useMemo(
    () =>
      afirmacoesDisponiveis(
        selecao.ms.map((m) => m.dados),
        selecao.qs.map((q) => q.dados),
        semente,
        selecao.rs.map((r) => r.dados),
      ),
    [selecao, semente],
  );
  const perguntas = useMemo(
    () =>
      perguntasDisponiveis(
        selecao.ms.map((m) => m.dados),
        selecao.qs.map((q) => q.dados),
        semente,
        selecao.rs.map((r) => r.dados),
      ),
    [selecao, semente],
  );
  const montagem = useMemo(() => {
    const validas = selecao.ms
      .map((m) => montagemDoMapa(m.dados, semente))
      .filter((x) => x !== null);
    return validas.length ? validas[semente % validas.length] : null;
  }, [selecao, semente]);
  const cartoesFonte = cartoes.filter((c) => fonte === "todos" || selecao.ids.has(c.dados.origem));
  const pendentes = cartoesFonte.filter((c) => cartaoPendente(c.dados));

  // materiais da seleção ainda sem cartões no formato novo; e cartões do formato antigo (termo solto na frente)
  const semCartoes = useMemo(() => {
    const comNovos = new Set(
      cartoes.filter((c) => (c.dados.versao ?? 0) >= VERSAO_CARTOES).map((c) => c.dados.origem),
    );
    return [
      ...selecao.ms.map((m) => ({
        id: m.id,
        titulo: m.dados.titulo,
        materiaId: m.dados.materiaId,
        fonte: { mapa: m.dados } as FonteMaterial,
      })),
      ...selecao.qs.map((q) => ({
        id: q.id,
        titulo: q.dados.titulo,
        materiaId: q.dados.materiaId,
        fonte: { questionario: q.dados } as FonteMaterial,
      })),
      ...selecao.rs.map((r) => ({
        id: r.id,
        titulo: r.dados.titulo,
        materiaId: r.dados.materiaId,
        fonte: { resumo: r.dados } as FonteMaterial,
      })),
    ].filter((m) => !comNovos.has(m.id));
  }, [selecao, cartoes]);
  const antigos = cartoesFonte.filter((c) => (c.dados.versao ?? 0) < VERSAO_CARTOES);

  const recorde = (jogo: Jogo) =>
    Math.max(0, ...partidas.filter((p) => p.dados.jogo === jogo).map((p) => p.dados.pontos));

  const disponivel: Record<Jogo, { ok: boolean; texto: string }> = {
    pares: {
      ok: pares.length >= 4,
      texto:
        pares.length >= 4
          ? `${pares.length} pares disponíveis`
          : "Precisa de 4+ conceitos (de mapas ou resumos)",
    },
    relampago: {
      ok: afirmacoes.length >= 5,
      texto:
        afirmacoes.length >= 5
          ? `${afirmacoes.length} afirmações`
          : "Precisa de questões Certo/Errado, resumos ou mapas com explicações",
    },
    montar: {
      ok: !!montagem,
      texto: montagem
        ? `${montagem.itens.length} subtópicos em ${montagem.ramos.length} ramos`
        : "Precisa de um mapa com 2+ ramos",
    },
    flashcards: {
      ok: pendentes.length > 0,
      texto: pendentes.length
        ? `${pendentes.length} para revisar hoje`
        : cartoesFonte.length
          ? "Tudo revisado por hoje"
          : "Crie os cartões abaixo",
    },
    masmorra: {
      ok: perguntas.length >= 6,
      texto:
        perguntas.length >= 6
          ? `${perguntas.length} perguntas`
          : "Precisa de 6+ perguntas (de questionários, mapas ou resumos)",
    },
    corrida: {
      ok: afirmacoes.length >= 5,
      texto:
        afirmacoes.length >= 5
          ? `${afirmacoes.length} afirmações`
          : "Precisa de questões Certo/Errado, resumos ou mapas com explicações",
    },
    defesa: {
      ok: pares.length >= 4,
      texto:
        pares.length >= 4
          ? `${pares.length} conceitos`
          : "Precisa de 4+ conceitos (de mapas ou resumos)",
    },
    horta: {
      ok: cartoesFonte.length > 0,
      texto: !cartoesFonte.length
        ? "Crie os cartões em Flashcards"
        : pendentes.length
          ? `${pendentes.length} plantas com sede`
          : `${cartoesFonte.length} plantas regadas`,
    },
  };

  /** Cartões de um material: com IA (regras de formulação no prompt) ou, se falhar, pelo gerador local. */
  async function cartoesDe(
    m: (typeof semCartoes)[number],
  ): Promise<{ cartoes: BaseCartao[]; ia: boolean }> {
    const f = m.fonte;
    const local = f.mapa
      ? cartoesDoMapa(f.mapa)
      : f.resumo
        ? cartoesDoResumo(f.resumo)
        : cartoesDoQuestionario(f.questionario!);
    const texto = materialParaCartoes(f);
    if (!iaDisponivel || texto.length < 200) return { cartoes: local, ia: false };
    try {
      const r = await fetch("/api/gerar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto, titulo: m.titulo, modo: perfil?.modo, alvo: "cartoes" }),
      });
      const d = r.ok ? await r.json() : null;
      if (d?.cartoes?.length >= 3) {
        const daIa = (d.cartoes as BaseCartao[]).map((c) => ({
          ...c,
          contexto: c.contexto ? `${m.titulo} › ${c.contexto}` : m.titulo,
        }));
        return { cartoes: daIa, ia: true };
      }
    } catch {
      /* cai no gerador local */
    }
    return { cartoes: local, ia: false };
  }

  async function criarCartoes(refazer = false) {
    if (
      refazer &&
      !confirm(
        `Refazer ${antigos.length} cartões com perguntas melhores? O progresso de revisão deles será reiniciado.`,
      )
    )
      return;
    setCriando(true);
    setAviso("");
    if (refazer) for (const c of antigos) await remover("cartao", c.id);
    let total = 0;
    let comIa = 0;
    for (const [i, m] of semCartoes.entries()) {
      setProgresso(`Criando cartões de "${m.titulo}" (${i + 1} de ${semCartoes.length})…`);
      const { cartoes: lista, ia } = await cartoesDe(m);
      for (const c of lista) await adicionar("cartao", novoCartao(c, m.id, m.materiaId));
      total += lista.length;
      if (ia) comIa++;
    }
    setProgresso("");
    setCriando(false);
    setAviso(
      `${total} cartões criados${comIa ? " com IA" : ""}. Eles já estão disponíveis para revisar.`,
    );
  }

  async function salvar(jogo: Jogo, r: ResultadoJogo) {
    await adicionar("partida", {
      jogo,
      titulo: selecao.titulo,
      materiaId: selecao.materiaId,
      ...r,
      data: new Date().toISOString(),
    });
  }

  if (jogando) {
    const comum = {
      recorde: jogando.recordeAntes,
      aoTerminar: (r: ResultadoJogo) => salvar(jogando.jogo, r),
      aoRepetir: () =>
        (jogando.jogo === "flashcards" || jogando.jogo === "horta") && !pendentes.length
          ? setJogando(null) // nada mais para revisar hoje
          : setJogando({
              jogo: jogando.jogo,
              rodada: jogando.rodada + 1,
              recordeAntes: recorde(jogando.jogo),
              sessao: jogando.jogo === "horta" ? cartoesFonte : pendentes,
            }),
      aoSair: () => setJogando(null),
    };
    const chave = `${jogando.jogo}-${jogando.rodada}`;
    return (
      <div
        className={
          telaCheia
            ? "tela-jogo-pixel fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-papel p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-4"
            : "mx-auto max-w-4xl"
        }
      >
        <div
          className={
            telaCheia ? "mx-auto flex min-h-full max-w-[1800px] flex-col justify-center" : undefined
          }
        >
          {jogando.jogo === "pares" && (
            <LigueOsPares key={chave} pares={pares} semente={semente} {...comum} />
          )}
          {jogando.jogo === "relampago" && (
            <Relampago key={chave} afirmacoes={afirmacoes} semente={semente} {...comum} />
          )}
          {jogando.jogo === "montar" && montagem && (
            <MonteOMapa key={chave} montagem={montagem} {...comum} />
          )}
          {jogando.jogo === "flashcards" && jogando.sessao && (
            <Flashcards key={chave} cartoes={jogando.sessao} {...comum} />
          )}
          {jogando.jogo === "masmorra" && (
            <Masmorra key={chave} perguntas={perguntas} semente={semente} {...comum} />
          )}
          {jogando.jogo === "corrida" && (
            <Corrida key={chave} afirmacoes={afirmacoes} semente={semente} {...comum} />
          )}
          {jogando.jogo === "defesa" && (
            <Defesa key={chave} pares={pares} semente={semente} {...comum} />
          )}
          {jogando.jogo === "horta" && jogando.sessao && (
            <Horta key={chave} cartoes={jogando.sessao} {...comum} />
          )}
        </div>
      </div>
    );
  }

  const semMaterial = !carregandoMapas && !mapas.length && !questionarios.length && !resumos.length;
  const ultimas = [...partidas]
    .sort((a, b) => b.dados.data.localeCompare(a.dados.data))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Mini games</h1>
        <p className="subtitulo mt-1">
          Jogos feitos com os seus mapas, resumos e questionários. Os acertos contam para o seu
          índice de evolução.
        </p>
      </header>

      {semMaterial ? (
        <div className="cartao space-y-3 text-center">
          <p className="font-titulo text-xl font-bold">Nenhum material ainda</p>
          <p className="subtitulo">
            Gere um mapa mental, um resumo ou um questionário a partir de um PDF, ou crie um mapa do
            zero. Os jogos usam esse conteúdo.
          </p>
          <Link href="/gerar" className="btn-primario">
            Gerar material
          </Link>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Partidas", partidas.length],
              ["Pontos no total", partidas.reduce((t, p) => t + p.dados.pontos, 0)],
              ["Cartões dominados", cartoes.filter((c) => c.dados.caixa >= 4).length],
              ["Para revisar hoje", cartoes.filter((c) => cartaoPendente(c.dados)).length],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="cartao p-4 sm:p-4">
                <dt className="text-xs font-semibold text-tinta-suave">{rotulo}</dt>
                <dd className="font-titulo text-2xl font-extrabold tabular-nums">{valor}</dd>
              </div>
            ))}
          </dl>

          <div className="cartao flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="fonte" className="rotulo">
                Jogar com
              </label>
              <select
                id="fonte"
                className="campo"
                value={fonte}
                onChange={(e) => setFonte(e.target.value)}
              >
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
                {resumos.length > 0 && (
                  <optgroup label="Resumos">
                    {resumos.map((r) => (
                      <option key={r.id} value={`r:${r.id}`}>
                        {r.dados.titulo}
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
              const melhores = partidas.filter((p) => p.dados.jogo === j.id);
              const melhorEstrelas = Math.max(
                0,
                ...melhores.map((p) => estrelas(p.dados.acertos, p.dados.total)),
              );
              return (
                <li key={j.id} className="cartao flex flex-col overflow-hidden p-0 sm:p-0">
                  <div
                    className="relative overflow-hidden px-5 pt-5 pb-4 text-white"
                    style={{ background: gradienteJogo(j.id) }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -top-8 -right-6 h-28 w-28 rounded-full bg-white/10"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-16 -bottom-10 h-20 w-20 rounded-full bg-white/10"
                    />
                    <div className="relative flex items-start gap-3">
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                        {j.sprite ? (
                          <SpritePixel sprite={j.sprite} tamanho={32} />
                        ) : (
                          <IconeJogo jogo={j.id} tamanho={26} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <h2 className="font-titulo text-xl leading-tight font-extrabold">
                          {j.nome}
                        </h2>
                        <p className="mt-0.5 text-xs font-semibold opacity-90">
                          {j.tecnica} · {IDENTIDADE[j.id].duracao}
                        </p>
                      </div>
                    </div>
                    <div className="relative mt-3 flex items-center gap-3 text-sm">
                      <span
                        className="flex gap-0.5"
                        aria-label={`Melhor desempenho: ${melhorEstrelas} de 3 estrelas`}
                      >
                        {[1, 2, 3].map((n) => (
                          <svg
                            key={n}
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className={n <= melhorEstrelas ? "" : "opacity-35"}
                          >
                            <path
                              d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
                              fill={n <= melhorEstrelas ? "#ffd43b" : "#fff"}
                            />
                          </svg>
                        ))}
                      </span>
                      <span className="font-semibold">
                        {rec > 0 ? `Recorde: ${rec}` : "Ainda sem partidas"}
                      </span>
                      {melhores.length > 0 && (
                        <span className="ml-auto opacity-90">
                          {melhores.length} {melhores.length === 1 ? "partida" : "partidas"}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <p className="text-sm text-tinta-suave">{j.descricao}</p>
                    <p
                      className={`flex items-center gap-1.5 text-sm font-semibold ${d.ok ? "text-verde" : "text-tinta-suave"}`}
                    >
                      <span aria-hidden="true">{d.ok ? "●" : "○"}</span>
                      {d.texto}
                    </p>
                    {j.id === "flashcards" && antigos.length > 0 && !criando && (
                      <div className="rounded-xl border border-ambar/40 bg-ambar-claro p-3 text-sm">
                        <p>
                          {antigos.length} cartões estão no formato antigo, com termos soltos na
                          frente em vez de perguntas.
                        </p>
                        <button
                          type="button"
                          className="btn-secundario mt-2 min-h-9 w-full text-sm"
                          onClick={() => criarCartoes(true)}
                        >
                          Refazer com perguntas melhores
                        </button>
                      </div>
                    )}
                    {j.id === "flashcards" && !antigos.length && semCartoes.length > 0 && (
                      <button
                        type="button"
                        className="btn-secundario min-h-9 text-sm"
                        onClick={() => criarCartoes()}
                        disabled={criando}
                      >
                        {criando
                          ? "Criando…"
                          : `Criar cartões de ${semCartoes.length} ${semCartoes.length === 1 ? "material" : "materiais"}${iaDisponivel ? " com IA" : ""}`}
                      </button>
                    )}
                    {j.id === "flashcards" && progresso && (
                      <p role="status" className="text-sm font-semibold text-destaque">
                        {progresso}
                      </p>
                    )}
                    <button
                      type="button"
                      className="btn-primario mt-auto min-h-12"
                      disabled={!d.ok}
                      style={d.ok ? { background: gradienteJogo(j.id), color: "#fff" } : undefined}
                      onClick={() => {
                        setAviso("");
                        setJogando({
                          jogo: j.id,
                          rodada: 0,
                          recordeAntes: recorde(j.id),
                          sessao:
                            j.id === "flashcards"
                              ? pendentes
                              : j.id === "horta"
                                ? cartoesFonte
                                : undefined,
                        });
                      }}
                    >
                      {j.id === "flashcards"
                        ? "Revisar agora"
                        : j.id === "horta"
                          ? "Ir para a horta"
                          : "Jogar"}{" "}
                      <span aria-hidden="true">▶</span>
                      <span className="sr-only"> {j.nome}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p
            aria-live="polite"
            className={aviso ? "rounded-xl bg-verde-claro p-3 text-sm text-verde" : "sr-only"}
          >
            {aviso}
          </p>

          {ultimas.length > 0 && (
            <section className="cartao" aria-labelledby="titulo-ultimas">
              <h2 id="titulo-ultimas" className="font-titulo text-xl font-bold">
                Últimas partidas
              </h2>
              <ul className="mt-3 divide-y divide-linha">
                {ultimas.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                  >
                    <span
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-white"
                      style={{ background: gradienteJogo(p.dados.jogo) }}
                    >
                      <IconeJogo jogo={p.dados.jogo} tamanho={14} />
                    </span>
                    <span className="font-semibold">
                      {JOGOS.find((j) => j.id === p.dados.jogo)?.nome}
                    </span>
                    <span className="text-tinta-suave">{p.dados.titulo}</span>
                    <span className="ml-auto font-titulo font-bold text-destaque">
                      {p.dados.pontos} pts
                    </span>
                    <span className="text-tinta-suave">
                      {p.dados.acertos}/{p.dados.total} ·{" "}
                      {new Date(p.dados.data).toLocaleDateString("pt-BR")}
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
