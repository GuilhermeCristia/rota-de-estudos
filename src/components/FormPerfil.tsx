"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { usePerfil } from "@/lib/store";
import { CORES_AVATAR, DIAS_SEMANA, type Perfil } from "@/lib/tipos";
import { Avatar } from "./Avatar";

export const PERFIL_PADRAO: Perfil = {
  nome: "",
  modo: "universitario",
  metaHorasSemana: 12,
  diasDisponiveis: [1, 2, 3, 4, 5],
};

/**
 * Formulário do perfil. No Plano mostra só o essencial; na página de perfil
 * (`completo`) inclui também avatar e bio.
 */
export function FormPerfil({
  titulo,
  completo = false,
}: {
  titulo: ReactNode;
  completo?: boolean;
}) {
  const { perfil, salvar, carregando } = usePerfil();
  const [form, setForm] = useState<Perfil>(PERFIL_PADRAO);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    if (!perfil) return;
    const f = { ...PERFIL_PADRAO, ...perfil };
    // perfis antigos de universitário guardavam o fim do semestre em dataProva
    if (f.modo === "universitario" && f.dataProva && !f.fimSemestre) {
      f.fimSemestre = f.dataProva;
      f.dataProva = undefined;
    }
    setForm(f);
  }, [perfil]);

  const concurseiro = form.modo === "concurseiro";

  async function enviar(e: FormEvent) {
    e.preventDefault();
    await salvar(form);
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2500);
  }

  function alternarDia(d: number) {
    setForm((f) => ({
      ...f,
      diasDisponiveis: f.diasDisponiveis.includes(d)
        ? f.diasDisponiveis.filter((x) => x !== d)
        : [...f.diasDisponiveis, d].sort(),
    }));
  }

  return (
    <form onSubmit={enviar} className="cartao space-y-5" aria-labelledby="titulo-perfil">
      <h2 id="titulo-perfil" className="font-titulo text-xl font-bold">
        {titulo}
      </h2>

      {completo && (
        <fieldset>
          <legend className="rotulo">Cor do avatar</legend>
          <div className="flex flex-wrap items-center gap-3">
            {CORES_AVATAR.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor ${i + 1}`}
                aria-pressed={(form.avatarCor ?? CORES_AVATAR[0]) === c}
                onClick={() => setForm({ ...form, avatarCor: c })}
                className={`rounded-full p-0.5 transition hover:scale-110 ${
                  (form.avatarCor ?? CORES_AVATAR[0]) === c
                    ? "ring-2 ring-destaque ring-offset-2 ring-offset-superficie"
                    : ""
                }`}
              >
                <Avatar nome={form.nome || "Estudante"} cor={c} tamanho={40} />
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="rotulo">Você estuda para…</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["universitario", "Faculdade", "Disciplinas e provas do semestre"],
              ["concurseiro", "Concurso", "Edital, pesos e data da prova"],
            ] as const
          ).map(([valor, rotulo, desc]) => (
            <label
              key={valor}
              className={`cursor-pointer rounded-2xl border-2 p-3 transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--foco)] ${
                form.modo === valor
                  ? "border-destaque bg-destaque-claro"
                  : "border-linha hover:border-destaque/50"
              }`}
            >
              <input
                type="radio"
                name="modo"
                value={valor}
                className="sr-only"
                checked={form.modo === valor}
                onChange={() => setForm({ ...form, modo: valor })}
              />
              <span className="block font-bold">{rotulo}</span>
              <span className="block text-sm text-tinta-suave">{desc}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="nome" className="rotulo">
            Seu nome
          </label>
          <input
            id="nome"
            autoComplete="name"
            className="campo"
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="objetivo" className="rotulo">
            {concurseiro ? "Concurso / cargo" : "Curso / período"}
          </label>
          <input
            id="objetivo"
            className="campo"
            placeholder={concurseiro ? "Ex.: TCE-MA – Auditor" : "Ex.: Sistemas de Informação – 7º"}
            value={form.objetivo ?? ""}
            onChange={(e) => setForm({ ...form, objetivo: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="meta" className="rotulo">
            Meta de horas por semana
          </label>
          <input
            id="meta"
            type="number"
            min={1}
            max={80}
            className="campo"
            value={form.metaHorasSemana}
            onChange={(e) => setForm({ ...form, metaHorasSemana: Number(e.target.value) })}
          />
        </div>
        <div>
          {concurseiro ? (
            <>
              <label htmlFor="prova" className="rotulo">
                Data da prova do concurso
              </label>
              <input
                id="prova"
                type="date"
                className="campo"
                value={form.dataProva ?? ""}
                onChange={(e) => setForm({ ...form, dataProva: e.target.value || undefined })}
              />
            </>
          ) : (
            <>
              <label htmlFor="fim-semestre" className="rotulo">
                Fim do semestre <span className="font-normal text-tinta-suave">(opcional)</span>
              </label>
              <input
                id="fim-semestre"
                type="date"
                className="campo"
                aria-describedby="dica-semestre"
                value={form.fimSemestre ?? ""}
                onChange={(e) => setForm({ ...form, fimSemestre: e.target.value || undefined })}
              />
              <p id="dica-semestre" className="mt-1 text-sm text-tinta-suave">
                As datas de prova ficam em cada disciplina.
              </p>
            </>
          )}
        </div>
        {completo && (
          <div className="sm:col-span-2">
            <label htmlFor="bio" className="rotulo">
              Sobre você <span className="font-normal text-tinta-suave">(opcional)</span>
            </label>
            <textarea
              id="bio"
              rows={2}
              maxLength={160}
              className="campo py-2.5"
              placeholder="Ex.: Estudo à noite depois do trabalho. Foco em Português e Raciocínio Lógico."
              value={form.bio ?? ""}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>
        )}
      </div>

      <fieldset>
        <legend className="rotulo">Dias disponíveis para estudar</legend>
        <div className="flex flex-wrap gap-2">
          {DIAS_SEMANA.map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={form.diasDisponiveis.includes(i)}
              onClick={() => alternarDia(i)}
              className={
                form.diasDisponiveis.includes(i)
                  ? "btn-primario min-w-14 px-3"
                  : "btn-secundario min-w-14 px-3"
              }
            >
              {d}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primario" disabled={carregando}>
          Salvar perfil
        </button>
        <span role="status" className="text-sm font-semibold text-verde">
          {salvo ? "Perfil salvo!" : ""}
        </span>
      </div>
    </form>
  );
}
