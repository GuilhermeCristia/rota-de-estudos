export type Modo = "universitario" | "concurseiro";

export interface Perfil {
  nome: string;
  modo: Modo;
  metaHorasSemana: number;
  diasDisponiveis: number[]; // 0 = domingo ... 6 = sábado
  dataProva?: string; // ISO (concurso ou próxima prova)
  objetivo?: string; // ex.: "TCE-MA Auditor" ou "Engenharia de Software - 6º período"
}

export interface Materia {
  nome: string;
  peso: number; // 1 a 5 (prioridade / peso no edital)
  cor: string;
  dataProva?: string; // universitários: data da prova da disciplina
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

export const CORES = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#dc2626", "#db2777", "#7c3aed", "#475569"];
