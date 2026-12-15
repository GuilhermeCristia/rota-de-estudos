import type { Materia, Perfil, Registro } from "@/lib/tipos";

let proximoId = 0;

/** Embrulha dados num registro, como o store devolve. */
export function registro<T>(dados: T, id = `r${++proximoId}`): Registro<T> {
  return { id, criado_em: "2026-01-01T00:00:00Z", dados };
}

export function perfil(extra: Partial<Perfil> = {}): Perfil {
  return {
    nome: "Ana",
    modo: "universitario",
    metaHorasSemana: 10,
    diasDisponiveis: [1, 2, 3, 4, 5],
    ...extra,
  };
}

export function materia(id: string, extra: Partial<Materia> = {}): Registro<Materia> {
  return registro({ nome: id, peso: 1, cor: "#5b3df5", ...extra }, id);
}

/** Data local (meio-dia, para não depender do fuso) no formato do app. */
export function dia(ano: number, mes: number, d: number) {
  return new Date(ano, mes - 1, d, 12);
}

export function iso(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}
