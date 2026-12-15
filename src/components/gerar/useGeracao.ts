"use client";

import { useState } from "react";
import {
  montarMaterial,
  mensagemDoResultado,
  nomeDoMaterial,
  textoSuficiente,
  type AlvoGeracao,
  type Alvos,
} from "@/lib/geracao";
import { extrairTextoPdf } from "@/lib/pdf";
import { TAMANHOS } from "@/lib/resumo";
import { adicionar } from "@/lib/store";
import type { Modo, TamanhoResumo } from "@/lib/tipos";

export type Etapa =
  | { tipo: "ocioso" }
  | { tipo: "lendo"; pagina: number; total: number }
  | { tipo: "gerando" }
  | { tipo: "erro"; msg: string };

export interface PedidoGeracao {
  arquivo: File | null;
  textoColado: string;
  titulo: string;
  materiaId: string;
  qtd: number;
  alvos: Alvos;
  tamanhoResumo: TamanhoResumo;
  modo?: Modo;
  usarIa: boolean;
}

/** Lê o PDF (ou o texto colado), pede à IA o que der e grava mapa, questionário e resumo. */
export function useGeracao() {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "ocioso" });
  const [resultado, setResultado] = useState("");
  const [gerados, setGerados] = useState<{
    mapa: string | null;
    questoes: boolean;
    resumo: boolean;
  }>({ mapa: null, questoes: false, resumo: false }); // links do resultado

  /** Devolve true se gerou e gravou (para o formulário se limpar). */
  async function gerar(p: PedidoGeracao): Promise<boolean> {
    setResultado("");
    try {
      let texto = p.textoColado.trim();
      if (p.arquivo) {
        setEtapa({ tipo: "lendo", pagina: 0, total: 0 });
        texto = await extrairTextoPdf(p.arquivo, (pagina, total) =>
          setEtapa({ tipo: "lendo", pagina, total }),
        );
      }
      if (!textoSuficiente(texto)) {
        setEtapa({
          tipo: "erro",
          msg: "Encontramos pouco texto. Se o PDF for digitalizado (imagem), cole o texto manualmente ou use um PDF com texto selecionável.",
        });
        return false;
      }
      const nome = nomeDoMaterial(p.titulo, p.arquivo?.name);
      setEtapa({ tipo: "gerando" });

      // mapa e questões em chamadas separadas e paralelas (cada uma com instruções próprias);
      // se uma parte falhar, só ela cai na geração local
      const pedirIa = async (alvo: AlvoGeracao) => {
        const r = await fetch("/api/gerar", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            texto,
            titulo: nome,
            quantidade: p.qtd,
            modo: p.modo,
            alvo,
            tamanho: p.tamanhoResumo,
          }),
        });
        if (!r.ok) throw r.status;
        return r.json();
      };
      const naoPedido = Promise.reject<never>(null);
      naoPedido.catch(() => undefined);
      const pedir = (alvo: AlvoGeracao) => (p.usarIa && p.alvos[alvo] ? pedirIa(alvo) : naoPedido);
      const [mapaIa, questoesIa, resumoIa] = await Promise.allSettled([
        pedir("mapa"),
        pedir("questoes"),
        pedir("resumo"),
      ]);

      const m = montarMaterial({
        texto,
        nome,
        qtd: p.qtd,
        modo: p.modo,
        tamanho: p.tamanhoResumo,
        alvos: p.alvos,
        usouIa: p.usarIa,
        respostas: { mapa: mapaIa, questoes: questoesIa, resumo: resumoIa },
      });

      const feitos: string[] = [];
      const vinculo = { titulo: nome, materiaId: p.materiaId || undefined };
      let idMapa: string | null = null;
      if (m.mapa) {
        idMapa = await adicionar("mapa", { ...vinculo, origem: m.origemMapa, ...m.mapa });
        feitos.push("mapa mental");
      }
      if (m.questoes.length) {
        await adicionar("questionario", {
          ...vinculo,
          origem: m.origemQuestoes,
          questoes: m.questoes,
        });
        feitos.push(`questionário com ${m.questoes.length} questões`);
      }
      if (m.resumo) {
        await adicionar("resumo", { ...m.resumo, ...vinculo });
        feitos.push(`resumo ${TAMANHOS[m.resumo.tamanho].rotulo.toLowerCase()}`);
      }
      setEtapa({ tipo: "ocioso" });
      setGerados({ mapa: idMapa, questoes: m.questoes.length > 0, resumo: !!m.resumo });
      setResultado(
        mensagemDoResultado({
          feitos,
          comIa: m.comIa,
          avisoIa: m.avisoIa,
          pediuQuestoes: p.alvos.questoes,
          questoes: m.questoes.length,
          qtd: p.qtd,
        }),
      );
      return true;
    } catch (err) {
      console.error(err);
      setEtapa({
        tipo: "erro",
        msg: "Não foi possível ler este PDF. Verifique se ele não está protegido por senha.",
      });
      return false;
    }
  }

  return { etapa, setEtapa, resultado, gerados, gerar };
}
