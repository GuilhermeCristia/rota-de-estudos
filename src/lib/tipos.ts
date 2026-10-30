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
  provas?: Prova[]; // universitários: provas da disciplina no semestre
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

export interface NoMapa {
  texto: string;
  filhos?: NoMapa[];
}

export interface MapaMental {
  titulo: string;
  materiaId?: string;
  origem: "local" | "ia";
  raiz: NoMapa;
}

export interface Questao {
  enunciado: string;
  alternativas: string[];
  correta: number;
  explicacao?: string;
}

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

export interface MapaTipos {
  perfil: Perfil;
  materia: Materia;
  sessao: Sessao;
  mapa: MapaMental;
  questionario: Questionario;
  tentativa: Tentativa;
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

export const CORES = ["#5b3df5", "#0e8fb8", "#0b9b6a", "#e8590c", "#e11d48", "#d6336c", "#8a3ffc", "#55516f"];
