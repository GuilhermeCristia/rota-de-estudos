import type { Materia, Perfil, Prova, Registro } from "./tipos";

export interface BlocoEstudo {
  materiaId: string;
  nome: string;
  cor: string;
  minutos: number;
  tipo: "teoria" | "questões" | "revisão";
}

/**
 * Distribui a meta semanal entre os dias disponíveis, proporcional ao peso de cada matéria.
 * Para universitários, matérias com prova nos próximos 14 dias ganham prioridade extra.
 * Para concurseiros, cada bloco alterna teoria / questões / revisão.
 */
export function gerarCronograma(perfil: Perfil, materias: Registro<Materia>[], hoje = new Date()) {
  const dias = [...perfil.diasDisponiveis].sort();
  const grade: Record<number, BlocoEstudo[]> = {};
  dias.forEach((d) => (grade[d] = []));
  if (!dias.length || !materias.length) return grade;

  const pesoEfetivo = (m: Registro<Materia>) => {
    const p = Math.max(1, Math.min(5, m.dados.peso || 1));
    const proxima = proximaProva(m.dados, hoje);
    return proxima && proxima.dias <= 14 ? p * 2 : p;
  };

  const totalMin = Math.max(60, (perfil.metaHorasSemana || 10) * 60);
  const somaPesos = materias.reduce((t, m) => t + pesoEfetivo(m), 0);
  const BLOCO = perfil.modo === "concurseiro" ? 50 : 45; // minutos por bloco

  // quantidade de blocos por matéria
  const fila: Registro<Materia>[] = [];
  const restantes = materias.map((m) => ({
    m,
    blocos: Math.max(1, Math.round(((pesoEfetivo(m) / somaPesos) * totalMin) / BLOCO)),
  }));
  // intercalar matérias (evita repetir a mesma matéria em sequência)
  let algum = true;
  while (algum) {
    algum = false;
    for (const r of restantes.sort((a, b) => b.blocos - a.blocos)) {
      if (r.blocos > 0) {
        fila.push(r.m);
        r.blocos--;
        algum = true;
      }
    }
  }

  const tipos: BlocoEstudo["tipo"][] =
    perfil.modo === "concurseiro"
      ? ["teoria", "questões", "revisão"]
      : ["teoria", "revisão", "questões"];
  const contadorTipo = new Map<string, number>();
  fila.forEach((m, i) => {
    const dia = dias[i % dias.length];
    const n = contadorTipo.get(m.id) ?? 0;
    contadorTipo.set(m.id, n + 1);
    grade[dia].push({
      materiaId: m.id,
      nome: m.dados.nome,
      cor: m.dados.cor,
      minutos: BLOCO,
      tipo: tipos[n % tipos.length],
    });
  });
  return grade;
}

export function diasAte(data?: string, hoje = new Date()) {
  if (!data) return null;
  const alvo = new Date(data + (data.length === 10 ? "T00:00:00" : ""));
  const h = new Date(hoje);
  h.setHours(0, 0, 0, 0);
  return Math.round((alvo.getTime() - h.getTime()) / 86400000);
}

/** Fim do semestre (universitário). Perfis antigos guardavam essa data em `dataProva`. */
export function fimDoSemestre(perfil: Perfil | null) {
  if (perfil?.modo !== "universitario") return undefined;
  return perfil.fimSemestre ?? perfil.dataProva;
}

/** Data da prova do concurso (só concurseiro). */
export function dataDoConcurso(perfil: Perfil | null) {
  return perfil?.modo === "concurseiro" ? perfil.dataProva : undefined;
}

/** Provas da disciplina em ordem de data, incluindo a `dataProva` do formato antigo. */
export function provasDaMateria(m: Materia): Prova[] {
  const lista = (m.provas ?? []).filter((p) => p.data);
  if (m.dataProva && !lista.some((p) => p.data === m.dataProva))
    lista.push({ nome: "Prova", data: m.dataProva });
  return lista.sort((a, b) => a.data.localeCompare(b.data));
}

export function proximaProva(m: Materia, hoje = new Date()) {
  for (const p of provasDaMateria(m)) {
    const dias = diasAte(p.data, hoje)!;
    if (dias >= 0) return { ...p, dias };
  }
  return null;
}

/** Todas as provas futuras de todas as disciplinas, da mais próxima para a mais distante. */
export function proximasProvas(materias: Registro<Materia>[], hoje = new Date()) {
  return materias
    .flatMap((m) =>
      provasDaMateria(m.dados)
        .map((p) => ({ ...p, dias: diasAte(p.data, hoje)!, materia: m }))
        .filter((p) => p.dias >= 0),
    )
    .sort((a, b) => a.dias - b.dias);
}

export function dataCurta(
  iso: string,
  opcoes: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit" },
) {
  return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR", opcoes);
}

export function textoDias(dias: number) {
  return dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`;
}

/* ---------- formulário de matérias (página Plano) ---------- */

/** Matéria como será salva: nome aparado, provas sem data descartadas, sem o campo legado. */
export function materiaParaSalvar(m: Materia): Materia {
  return {
    ...m,
    nome: m.nome.trim(),
    provas: (m.provas ?? [])
      .filter((p) => p.data)
      .map((p) => ({ nome: p.nome.trim(), data: p.data })),
    dataProva: undefined,
  };
}

/** Matéria aberta para edição: a data antiga (dataProva) vira item de `provas`. */
export function materiaParaEdicao(m: Materia): Materia {
  return { ...m, provas: provasDaMateria(m), dataProva: undefined };
}

/** Provas de hoje em diante, com os dias que faltam. */
export function provasFuturas(m: Materia, hoje = new Date()) {
  return provasDaMateria(m)
    .map((p) => ({ ...p, dias: diasAte(p.data, hoje)! }))
    .filter((p) => p.dias >= 0);
}

export function contarPorMateria(itens: { dados: { materiaId: string } }[], materiaId: string) {
  return itens.filter((x) => x.dados.materiaId === materiaId).length;
}
