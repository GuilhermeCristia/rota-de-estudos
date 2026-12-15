"use client";

import { useMemo, useState } from "react";
import type { ResultadoJogo } from "@/components/jogos/comum";
import {
  cartoesDaFonte,
  disponibilidade,
  materiaisSemCartoes,
  pendentesHoje,
  recordeDe,
  selecionarMaterial,
} from "@/lib/hubJogos";
import {
  afirmacoesDisponiveis,
  montagemDoMapa,
  paresDisponiveis,
  perguntasDisponiveis,
} from "@/lib/jogos";
import { VERSAO_CARTOES } from "@/lib/cartoes";
import { adicionar, useColecao } from "@/lib/store";
import type { Cartao, Jogo, Registro } from "@/lib/tipos";

/**
 * Partida em andamento.
 * `sessao`: cartões congelados no início da revisão (os pendentes mudam a cada resposta).
 * `recordeAntes`: salvar a partida muda o recorde, e o resultado precisa comparar com o anterior.
 */
export interface PartidaAtual {
  jogo: Jogo;
  rodada: number;
  recordeAntes: number;
  sessao?: Registro<Cartao>[];
}

/** Dados da página de mini games: material escolhido, conteúdo de cada jogo e partida atual. */
export function useHubJogos() {
  const { itens: mapas, carregando: carregandoMapas } = useColecao("mapa");
  const { itens: questionarios } = useColecao("questionario");
  const { itens: partidas } = useColecao("partida");
  const { itens: cartoes } = useColecao("cartao");
  const { itens: resumos } = useColecao("resumo");
  const [fonte, setFonte] = useState("todos"); // "todos" | "mapa:<id>" | "q:<id>" | "r:<id>"
  const [jogando, setJogando] = useState<PartidaAtual | null>(null);

  const selecao = useMemo(
    () => selecionarMaterial(fonte, mapas, questionarios, resumos),
    [fonte, mapas, questionarios, resumos],
  );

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
  const cartoesFonte = cartoesDaFonte(fonte, selecao, cartoes);
  const pendentes = pendentesHoje(cartoesFonte);

  // materiais da seleção ainda sem cartões no formato novo; e cartões do formato antigo (termo solto na frente)
  const semCartoes = useMemo(() => materiaisSemCartoes(selecao, cartoes), [selecao, cartoes]);
  const antigos = cartoesFonte.filter((c) => (c.dados.versao ?? 0) < VERSAO_CARTOES);

  const recorde = (jogo: Jogo) => recordeDe(partidas, jogo);

  const disponivel = disponibilidade({
    pares: pares.length,
    afirmacoes: afirmacoes.length,
    perguntas: perguntas.length,
    montagem: montagem ? { itens: montagem.itens.length, ramos: montagem.ramos.length } : null,
    pendentes: pendentes.length,
    cartoes: cartoesFonte.length,
  });

  function comecar(jogo: Jogo) {
    setJogando({
      jogo,
      rodada: 0,
      recordeAntes: recorde(jogo),
      sessao: jogo === "flashcards" ? pendentes : jogo === "horta" ? cartoesFonte : undefined,
    });
  }

  function repetir() {
    if (!jogando) return;
    if ((jogando.jogo === "flashcards" || jogando.jogo === "horta") && !pendentes.length)
      setJogando(null); // nada mais para revisar hoje
    else
      setJogando({
        jogo: jogando.jogo,
        rodada: jogando.rodada + 1,
        recordeAntes: recorde(jogando.jogo),
        sessao: jogando.jogo === "horta" ? cartoesFonte : pendentes,
      });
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

  return {
    mapas,
    questionarios,
    resumos,
    partidas,
    cartoes,
    carregandoMapas,
    fonte,
    setFonte,
    semCartoes,
    antigos,
    disponivel,
    recorde,
    jogando,
    comecar,
    repetir,
    sair: () => setJogando(null),
    salvar,
    conteudo: { pares, afirmacoes, perguntas, montagem, semente },
  };
}
