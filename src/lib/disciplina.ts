import { diasAte, provasDaMateria } from "./plano";
import type { Anexo, Anotacao, Materia, MapaMental, Questionario, Registro } from "./tipos";

/** Conteúdo de uma disciplina: anexos (mais novos primeiro), anotações por data e contagens. */
export function conteudoDaDisciplina(
  id: string,
  todosAnexos: Registro<Anexo>[],
  todasAnotacoes: Registro<Anotacao>[],
  mapas: Registro<MapaMental>[],
  questionarios: Registro<Questionario>[],
) {
  return {
    anexos: todosAnexos.filter((a) => a.dados.materiaId === id).reverse(),
    anotacoes: todasAnotacoes
      .filter((n) => n.dados.materiaId === id)
      .sort((a, b) => b.dados.data.localeCompare(a.dados.data)),
    nMapas: mapas.filter((m) => m.dados.materiaId === id).length,
    nQuestionarios: questionarios.filter((q) => q.dados.materiaId === id).length,
  };
}

/** Todas as provas da disciplina com os dias que faltam (negativo = já passou). */
export function provasComDias(m: Materia, hoje = new Date()) {
  return provasDaMateria(m).map((p) => ({ ...p, dias: diasAte(p.data, hoje)! }));
}

/** Cor da etiqueta da prova: riscada se passou, âmbar em até 14 dias. */
export function classeDaProva(dias: number) {
  return dias < 0
    ? "bg-papel text-tinta-suave line-through"
    : dias <= 14
      ? "bg-ambar-claro text-ambar"
      : "bg-papel text-tinta-suave";
}
