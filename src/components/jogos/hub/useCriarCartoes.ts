"use client";

import { useState } from "react";
import { useIa } from "@/components/useIa";
import type { MaterialSemCartoes } from "@/lib/hubJogos";
import {
  cartoesDoMapa,
  cartoesDoQuestionario,
  cartoesDoResumo,
  materialParaCartoes,
  novoCartao,
  type BaseCartao,
} from "@/lib/jogos";
import { pedirIa } from "@/lib/iaCliente";
import { adicionar, remover, usePerfil } from "@/lib/store";
import type { Cartao, Registro } from "@/lib/tipos";

/** Cria (ou refaz) os flashcards dos materiais, com IA quando disponível. */
export function useCriarCartoes(semCartoes: MaterialSemCartoes[], antigos: Registro<Cartao>[]) {
  const [criando, setCriando] = useState(false);
  const [progresso, setProgresso] = useState("");
  const [aviso, setAviso] = useState("");
  const { iaDisponivel } = useIa();
  const { perfil } = usePerfil();

  /** Cartões de um material: com IA (regras de formulação no prompt) ou, se falhar, pelo gerador local. */
  async function cartoesDe(m: MaterialSemCartoes): Promise<{ cartoes: BaseCartao[]; ia: boolean }> {
    const f = m.fonte;
    const local = f.mapa
      ? cartoesDoMapa(f.mapa)
      : f.resumo
        ? cartoesDoResumo(f.resumo)
        : cartoesDoQuestionario(f.questionario!);
    const texto = materialParaCartoes(f);
    if (!iaDisponivel || texto.length < 200) return { cartoes: local, ia: false };
    try {
      const d = await pedirIa<{ cartoes?: BaseCartao[] }>({
        texto,
        titulo: m.titulo,
        modo: perfil?.modo,
        alvo: "cartoes",
      });
      if (d.cartoes && d.cartoes.length >= 3) {
        const daIa = d.cartoes.map((c) => ({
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

  return { criando, progresso, aviso, setAviso, iaDisponivel, criarCartoes };
}
