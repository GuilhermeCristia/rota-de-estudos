import { dataCurta, textoDias, type proximasProvas } from "@/lib/plano";

/** Próximas provas das disciplinas (universitários), as de até 14 dias em destaque. */
export function ProximasProvas({ provas }: { provas: ReturnType<typeof proximasProvas> }) {
  return (
    <section className="cartao" aria-labelledby="titulo-provas">
      <h2 id="titulo-provas" className="font-titulo text-xl font-semibold">
        Próximas provas
      </h2>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {provas.slice(0, 9).map((p) => (
          <li
            key={`${p.materia.id}-${p.data}-${p.nome}`}
            className={`flex items-center gap-3 rounded-2xl border p-3 ${p.dias <= 14 ? "border-ambar/40 bg-ambar-claro" : "border-linha"}`}
          >
            <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-superficie py-1 leading-tight">
              <span className="font-titulo text-lg font-bold">
                {dataCurta(p.data, { day: "2-digit" })}
              </span>
              <span className="text-xs text-tinta-suave uppercase">
                {dataCurta(p.data, { month: "short" }).replace(".", "")}
              </span>
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-semibold">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: p.materia.dados.cor }}
                  aria-hidden="true"
                />
                <span className="truncate">{p.materia.dados.nome}</span>
              </span>
              <span
                className={`block text-sm ${p.dias <= 14 ? "font-semibold text-ambar" : "text-tinta-suave"}`}
              >
                {p.nome || "Prova"} · {textoDias(p.dias)}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {provas.length > 9 && (
        <p className="mt-3 text-sm text-tinta-suave">e mais {provas.length - 9} provas depois.</p>
      )}
    </section>
  );
}
