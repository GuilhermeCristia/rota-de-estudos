import { formatarMinutos } from "@/lib/indice";
import { textoDias, type gerarCronograma, type proximasProvas } from "@/lib/plano";
import { DIAS_SEMANA } from "@/lib/tipos";

/** Cronograma da semana, com os avisos de prova e de fim de semestre. */
export function CronogramaSemana({
  cronograma,
  concurseiro,
  temPerfil,
  temMaterias,
  diasConcurso,
  diasSemestre,
  provas,
}: {
  cronograma: ReturnType<typeof gerarCronograma> | null;
  concurseiro: boolean;
  temPerfil: boolean;
  temMaterias: boolean;
  diasConcurso: number | null;
  diasSemestre: number | null;
  provas: ReturnType<typeof proximasProvas>;
}) {
  return (
    <section className="cartao" aria-labelledby="titulo-cronograma">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="titulo-cronograma" className="font-titulo text-xl font-semibold">
          3. Cronograma da semana
        </h2>
        <div className="flex flex-wrap gap-2">
          {concurseiro && diasConcurso !== null && diasConcurso >= 0 && (
            <p className="etiqueta bg-ambar-claro text-ambar">
              {diasConcurso === 0 ? "A prova é hoje!" : `Faltam ${diasConcurso} dias para a prova`}
            </p>
          )}
          {!concurseiro && provas[0] && (
            <p className="etiqueta bg-ambar-claro text-ambar">
              Próxima prova: {provas[0].materia.dados.nome} ({provas[0].nome || "Prova"}){" "}
              {textoDias(provas[0].dias)}
            </p>
          )}
          {!concurseiro && diasSemestre !== null && diasSemestre >= 0 && (
            <p className="etiqueta bg-destaque-claro text-destaque-forte">
              {diasSemestre === 0
                ? "O semestre termina hoje"
                : `Semestre termina em ${diasSemestre} dias`}
            </p>
          )}
        </div>
      </div>
      {!temPerfil ? (
        <p className="subtitulo mt-3">Salve seu perfil para gerar o cronograma.</p>
      ) : !temMaterias ? (
        <p className="subtitulo mt-3">Cadastre ao menos uma matéria.</p>
      ) : (
        <>
          {!concurseiro && (
            <p className="subtitulo mt-1 text-sm">
              Disciplinas com prova nos próximos 14 dias ganham o dobro de tempo.
            </p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {DIAS_SEMANA.map((nome, d) => {
              const blocos = cronograma?.[d];
              if (!blocos) return null;
              const total = blocos.reduce((t, b) => t + b.minutos, 0);
              return (
                <div key={nome} className="rounded-xl border border-linha p-3">
                  <h3 className="flex items-baseline justify-between font-bold">
                    {nome}{" "}
                    <span className="text-xs font-normal text-tinta-suave">
                      {formatarMinutos(total)}
                    </span>
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {blocos.map((b, i) => (
                      <li
                        key={i}
                        className="rounded-lg border-l-4 bg-papel p-2 text-sm"
                        style={{ borderLeftColor: b.cor }}
                      >
                        <span className="block font-semibold">{b.nome}</span>
                        <span className="text-tinta-suave">
                          {b.minutos} min · {b.tipo}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
