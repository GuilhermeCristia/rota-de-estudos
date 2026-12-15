import { gerarMapaLocal } from "@/lib/mapa";
import { gerarQuestoesLocal } from "@/lib/questoes";
import { gerarResumoLocal } from "@/lib/resumo";
import type { MapaMental, Questionario, Resumo } from "@/lib/tipos";
import { TEXTO_LICITACOES, TEXTO_REDES } from "./fixtures";

/* Materiais de exemplo (mapa, questionário e resumo) para os testes de jogos e cartões. */

export const MAPA: MapaMental = {
  titulo: "Redes",
  origem: "manual",
  raiz: {
    texto: "Redes",
    filhos: [
      {
        // nível 1: categoria, não conceito
        texto: "Conceitos fundamentais",
        tipo: "definicao",
        detalhe: "Ideias básicas que todo estudante de redes precisa conhecer.",
        filhos: [
          {
            texto: "Protocolo",
            tipo: "definicao",
            filhos: [{ texto: "Conjunto de regras que define a comunicação entre dispositivos" }],
          },
          {
            texto: "Roteador",
            detalhe:
              "Equipamento que encaminha pacotes entre redes diferentes usando o roteador de borda.",
          },
          { texto: "Latência", detalhe: "Tempo que um pacote leva para ir da origem ao destino." },
        ],
      },
      {
        texto: "Handshake do TCP",
        tipo: "processo",
        filhos: [{ texto: "SYN" }, { texto: "SYN-ACK" }, { texto: "ACK" }],
      },
      {
        texto: "Camadas do TCP/IP",
        filhos: [
          { texto: "Aplicação" },
          { texto: "Transporte" },
          { texto: "Internet" },
          { texto: "Acesso à rede" },
        ],
      },
      {
        texto: "Cuidados",
        filhos: [
          {
            texto: "Firewall",
            tipo: "atencao",
            detalhe: "Não bloqueia ataques que chegam por conexões já autorizadas.",
          },
          {
            texto: "O cabeçalho do UDP tem 8 bytes",
            detalhe: "O cabeçalho do protocolo UDP tem apenas 8 bytes, menor que o do TCP.",
          },
        ],
      },
    ],
  },
};

export const QUESTIONARIO: Questionario = {
  titulo: "Redes",
  origem: "local",
  questoes: [
    {
      tipo: "certo-errado",
      enunciado: "Julgue o item a seguir.\n\nO protocolo UDP garante a entrega dos pacotes.",
      alternativas: ["Certo", "Errado"],
      correta: 1,
      explicacao: "O UDP não garante a entrega.",
    },
    {
      tipo: "conceito",
      enunciado:
        'Segundo o material, a descrição abaixo corresponde a qual conceito?\n\n"Sistema que filtra o tráfego da rede de acordo com regras definidas"',
      alternativas: ["VPN", "Firewall", "Roteador", "Switch"],
      correta: 1,
    },
    {
      tipo: "definicao",
      enunciado: "Segundo o material, protocolo TCP é:",
      alternativas: ["Sem conexão", "Orientado à conexão", "Uma camada física", "Um cabo"],
      correta: 1,
    },
    {
      tipo: "exceto",
      enunciado: "São camadas do modelo OSI, EXCETO:",
      alternativas: ["Física", "Enlace", "Firewall", "Rede"],
      correta: 2,
    },
    {
      tipo: "afirmativas",
      enunciado: "Considere as afirmativas.\n\nI. A\nII. B\nIII. C\n\nEstá(ão) correta(s):",
      alternativas: ["Apenas I", "Apenas II", "Apenas I e II", "I, II e III"],
      correta: 3,
    },
    {
      tipo: "lacuna",
      enunciado: 'Complete a lacuna:\n\n"O protocolo DNS usa a porta _____."',
      alternativas: ["53", "80", "22", "443"],
      correta: 0,
    },
  ],
};

export const RESUMO: Resumo = {
  titulo: "Redes",
  origem: "local",
  tamanho: "curto",
  visaoGeral: "Visão geral sobre redes de computadores.",
  secoes: [
    {
      titulo: "Transporte",
      destaque: "TCP é confiável, UDP é rápido.",
      pontos: [
        "O protocolo TCP garante a entrega ordenada dos dados entre os processos.",
        "O protocolo UDP tem cabeçalho de 8 bytes e não faz retransmissão.",
      ],
    },
  ],
  conceitos: [
    { termo: "TCP", definicao: "Protocolo orientado à conexão que garante a entrega" },
    { termo: "UDP", definicao: "Protocolo sem conexão que não garante a entrega" },
    { termo: "DNS", definicao: "Serviço que traduz nomes de domínio em endereços IP" },
  ],
  atencao: ["Não confunda TCP com UDP."],
  revisao: ["O que é TCP?"],
};

// material gerado a partir dos textos de exemplo, como o app faz sem IA
export const GERADOS = [TEXTO_REDES, TEXTO_LICITACOES].map((texto, i) => ({
  mapa: {
    titulo: `Material ${i}`,
    origem: "local",
    ...gerarMapaLocal(texto, `Material ${i}`),
  } as MapaMental,
  questionario: {
    titulo: `Material ${i}`,
    origem: "local",
    questoes: gerarQuestoesLocal(texto, 12),
  } as Questionario,
  resumo: { ...gerarResumoLocal(texto, `Material ${i}`, "medio") } as Resumo,
}));
export const MAPAS = GERADOS.map((g) => g.mapa);
export const QUESTIONARIOS = GERADOS.map((g) => g.questionario);
export const RESUMOS = GERADOS.map((g) => g.resumo);
