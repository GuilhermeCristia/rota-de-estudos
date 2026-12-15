"use client";

import { useState } from "react";
import {
  juntarNomes,
  montarMaterial,
  mensagemDoResultado,
  nomeDoMaterial,
  textoSuficiente,
  type AlvoGeracao,
  type Alvos,
  type MaterialGerado,
} from "@/lib/geracao";
import { pedirIa } from "@/lib/iaCliente";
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

  const falhar = (msg: string) => {
    setEtapa({ tipo: "erro", msg });
    return false;
  };

  /** Devolve true se gerou e gravou (para o formulário se limpar). */
  async function gerar(p: PedidoGeracao): Promise<boolean> {
    setResultado("");
    let texto = p.textoColado.trim();
    if (p.arquivo) {
      setEtapa({ tipo: "lendo", pagina: 0, total: 0 });
      try {
        texto = await extrairTextoPdf(p.arquivo, (pagina, total) =>
          setEtapa({ tipo: "lendo", pagina, total }),
        );
      } catch (err) {
        console.error(err);
        return falhar(
          "Não foi possível ler este PDF. Verifique se ele não está protegido por senha.",
        );
      }
    }
    if (!textoSuficiente(texto))
      return falhar(
        "Encontramos pouco texto. Se o PDF for digitalizado (imagem), cole o texto manualmente ou use um PDF com texto selecionável.",
      );
    const nome = nomeDoMaterial(p.titulo, p.arquivo?.name);
    setEtapa({ tipo: "gerando" });

    let m: MaterialGerado;
    try {
      // mapa e questões em chamadas separadas e paralelas (cada uma com instruções próprias);
      // se uma parte falhar, só ela cai na geração local
      const pedir = <A extends AlvoGeracao>(alvo: A) =>
        p.usarIa && p.alvos[alvo]
          ? pedirIa({
              texto,
              titulo: nome,
              quantidade: p.qtd,
              modo: p.modo,
              alvo,
              tamanho: p.tamanhoResumo,
            })
          : Promise.reject<never>(null);
      const [mapaIa, questoesIa, resumoIa] = await Promise.allSettled([
        pedir("mapa"),
        pedir("questoes"),
        pedir("resumo"),
      ]);
      m = montarMaterial({
        texto,
        nome,
        qtd: p.qtd,
        modo: p.modo,
        tamanho: p.tamanhoResumo,
        alvos: p.alvos,
        usouIa: p.usarIa,
        respostas: { mapa: mapaIa, questoes: questoesIa, resumo: resumoIa },
      });
    } catch (err) {
      console.error(err);
      return falhar("Não foi possível gerar o material a partir deste texto. Tente de novo.");
    }

    const feitos: string[] = [];
    let idMapa: string | null = null;
    try {
      const vinculo = { titulo: nome, materiaId: p.materiaId || undefined };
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
    } catch (err) {
      console.error(err);
      const salvos = feitos.length ? ` Já foram salvos: ${juntarNomes(feitos)}.` : "";
      return falhar(
        `Não foi possível salvar o material gerado. Verifique sua conexão e tente de novo.${salvos}`,
      );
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
  }

  return { etapa, setEtapa, resultado, gerados, gerar };
}
