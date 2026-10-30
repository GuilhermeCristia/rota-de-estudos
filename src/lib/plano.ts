import type { Materia, Perfil, Registro } from "./tipos";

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
    let p = Math.max(1, Math.min(5, m.dados.peso || 1));
    if (m.dados.dataProva) {
      const diasAte = (new Date(m.dados.dataProva).getTime() - hoje.getTime()) / 86400000;
      if (diasAte >= 0 && diasAte <= 14) p *= 2;
    }
    return p;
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
    perfil.modo === "concurseiro" ? ["teoria", "questões", "revisão"] : ["teoria", "revisão", "questões"];
  const contadorTipo = new Map<string, number>();
  fila.forEach((m, i) => {
    const dia = dias[i % dias.length];
    const n = contadorTipo.get(m.id) ?? 0;
    contadorTipo.set(m.id, n + 1);
    grade[dia].push({ materiaId: m.id, nome: m.dados.nome, cor: m.dados.cor, minutos: BLOCO, tipo: tipos[n % tipos.length] });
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
