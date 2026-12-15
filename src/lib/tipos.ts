export type Modo = "universitario" | "concurseiro";

export interface Perfil {
  nome: string;
  modo: Modo;
  metaHorasSemana: number;
  diasDisponiveis: number[]; // 0 = domingo ... 6 = sábado
  dataProva?: string; // ISO; concurseiros: data da prova do concurso (perfis antigos de universitário guardavam aqui o fim do semestre)
  fimSemestre?: string; // ISO; universitários
  objetivo?: string; // ex.: "TCE-MA Auditor" ou "Engenharia de Software - 6º período"
  avatarCor?: string; // uma das CORES_AVATAR
  bio?: string;
}

export interface Materia {
  nome: string;
  peso: number; // 1 a 5 (prioridade / peso no edital)
  cor: string;
  provas?: Prova[]; // universitários: provas da matéria no semestre
  dataProva?: string; // legado (uma única prova); lido por provasDaMateria()
}

export interface Prova {
  nome: string; // ex.: "P1", "Trabalho", "Final"
  data: string; // ISO (AAAA-MM-DD)
}

export interface Sessao {
  materiaId: string;
  minutos: number;
  data: string; // ISO
  anotacao?: string;
}

/** Natureza do conteúdo do nó; vira um selo no mapa e ajuda a revisar (ex.: só as "atenção"). */
export type TipoNo =
  "definicao" | "exemplo" | "processo" | "comparacao" | "atencao" | "formula" | "dado";

export interface NoMapa {
  texto: string; // ideia curta (palavra-chave ou frase curta)
  tipo?: TipoNo;
  detalhe?: string; // explicação mostrada ao selecionar o nó
  filhos?: NoMapa[];
}

/** Ligação entre nós de ramos diferentes, como nos mapas conceituais ("depende de", "contrasta com"). */
export interface ConexaoMapa {
  de: string; // texto do nó de origem
  para: string; // texto do nó de destino
  rotulo: string;
}

export interface MapaMental {
  titulo: string;
  materiaId?: string;
  origem: "local" | "ia" | "manual";
  raiz: NoMapa;
  resumo?: string; // síntese do mapa (2 a 3 frases)
  conexoes?: ConexaoMapa[];
  editadoEm?: string;
}

export interface Questao {
  enunciado: string;
  alternativas: string[];
  correta: number;
  explicacao?: string;
  tipo?: TipoQuestao;
  nivel?: "facil" | "medio" | "dificil";
}

export type TipoQuestao =
  | "definicao"
  | "conceito"
  | "certo-errado"
  | "afirmativas"
  | "exceto"
  | "numerica"
  | "lacuna"
  | "aplicacao";

export interface Questionario {
  titulo: string;
  materiaId?: string;
  origem: "local" | "ia" | "manual";
  questoes: Questao[];
}

export interface Tentativa {
  questionarioId: string;
  materiaId?: string;
  acertos: number;
  total: number;
  data: string;
}

/** PDF de apoio de uma matéria. O arquivo fica no Supabase Storage (logado) ou no IndexedDB (modo local). */
export interface Anexo {
  materiaId: string;
  nome: string;
  tamanho: number; // bytes
  local: boolean; // true = IndexedDB deste navegador
  caminho: string; // caminho no bucket ou chave no IndexedDB
}

export interface Anotacao {
  materiaId: string;
  texto: string;
  data: string; // ISO
  editadaEm?: string;
  anexoId?: string; // anotação sobre um PDF específico
}

export type TamanhoResumo = "curto" | "medio" | "detalhado";

/** Resumo de estudo estruturado de um material (PDF, slides ou texto). */
export interface Resumo {
  titulo: string;
  materiaId?: string;
  origem: "ia" | "local";
  tamanho: TamanhoResumo;
  visaoGeral: string;
  secoes: { titulo: string; pontos: string[]; destaque?: string }[];
  conceitos: { termo: string; definicao: string }[];
  atencao: string[]; // pegadinhas, exceções, erros comuns
  revisao: string[]; // perguntas de autoteste
}

export type Jogo =
  "pares" | "relampago" | "montar" | "flashcards" | "masmorra" | "corrida" | "defesa" | "horta";

/** Resultado de uma partida de mini game; os acertos entram no índice de evolução. */
export interface Partida {
  jogo: Jogo;
  titulo: string; // material jogado
  materiaId?: string;
  pontos: number;
  acertos: number;
  total: number;
  segundos: number;
  data: string; // ISO
  maiorCombo?: number; // jogos com sequência de acertos
}

/** Flashcard com repetição espaçada (caixas de Leitner). */
export interface Cartao {
  frente: string; // sempre uma pergunta completa
  verso: string; // resposta curta primeiro; detalhes depois de uma linha em branco
  contexto?: string; // tema mostrado acima da pergunta ("Redes › Protocolos")
  versao?: number; // 2 = gerado com as regras de formulação; sem versão = formato antigo
  origem: string; // material de origem: id do mapa, questionário ou resumo de onde saiu
  materiaId?: string;
  caixa: number; // 0 = novo/errado … 5 = dominado
  proxima: string; // AAAA-MM-DD: quando revisar de novo
  acertos: number;
  erros: number;
}

export interface MapaTipos {
  perfil: Perfil;
  materia: Materia;
  sessao: Sessao;
  mapa: MapaMental;
  questionario: Questionario;
  tentativa: Tentativa;
  anexo: Anexo;
  anotacao: Anotacao;
  partida: Partida;
  cartao: Cartao;
  resumo: Resumo;
}

export type TipoRegistro = keyof MapaTipos;

export interface Registro<T> {
  id: string;
  criado_em: string;
  dados: T;
}

export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Fundos do avatar: gradientes escuros o bastante para texto branco (≥ 4,5:1). */
export const CORES_AVATAR = [
  "linear-gradient(135deg, #5b3df5, #8a3ffc)",
  "linear-gradient(135deg, #b4440a, #d6336c)",
  "linear-gradient(135deg, #0b7a53, #0e7fa6)",
  "linear-gradient(135deg, #4325d6, #0e7fa6)",
  "linear-gradient(135deg, #be185d, #7c3aed)",
  "linear-gradient(135deg, #16132b, #55516f)",
];

export const CORES = [
  "#5b3df5",
  "#0e8fb8",
  "#0b9b6a",
  "#e8590c",
  "#e11d48",
  "#d6336c",
  "#8a3ffc",
  "#55516f",
];
