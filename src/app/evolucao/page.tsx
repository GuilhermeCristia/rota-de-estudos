"use client";

import { useMemo } from "react";
import { AnelIndice, BarraProgresso, GraficoBarras, GraficoLinha } from "@/components/Graficos";
import { calcularIndice, desempenhoPorMateria, formatarMinutos, minutosPorSemana, rotuloIndice } from "@/lib/indice";
import { useColecao, usePerfil } from "@/lib/store";

export default function EvolucaoPage() {
  const { perfil } = usePerfil();
  const { itens: materias } = useColecao("materia");
  const { itens: sessoes } = useColecao("sessao");
  const { itens: tentativas } = useColecao("tentativa");
  const { itens: partidas } = useColecao("partida");

  const r = useMemo(() => calcularIndice(perfil, sessoes, tentativas, partidas), [perfil, sessoes, tentativas, partidas]);
  const semanas = useMemo(() => minutosPorSemana(sessoes, 8), [sessoes]);
  const porMateria = useMemo(() => desempenhoPorMateria(materias, tentativas, sessoes), [materias, tentativas, sessoes]);
  const historico = useMemo(
    () =>
      [...tentativas]
        .sort((a, b) => a.dados.data.localeCompare(b.dados.data))
        .slice(-20)
        .map((t) => ({
          rotulo: new Date(t.dados.data).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
          valor: Math.round((t.dados.acertos / t.dados.total) * 100),
        })),
    [tentativas]
  );
  const totalMin = sessoes.reduce((t, s) => t + s.dados.minutos, 0);
  const pior = porMateria.filter((m) => m.aproveitamento !== null).sort((a, b) => a.aproveitamento! - b.aproveitamento!)[0];
  const menosEstudada = [...porMateria].sort((a, b) => a.minutos - b.minutos)[0];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Índice de evolução</h1>
        <p className="subtitulo mt-1">
          Combina constância (35%), cumprimento da meta semanal (30%) e acertos nos questionários e mini games (35%).
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <section className="cartao flex flex-col items-center justify-center" aria-label="Índice atual">
          <AnelIndice valor={r.indice} rotulo={rotuloIndice(r.indice)} tamanho={210} />
        </section>
        <section className="cartao space-y-4" aria-labelledby="titulo-componentes">
          <h2 id="titulo-componentes" className="font-titulo text-lg font-semibold">
            Componentes
          </h2>
          <BarraProgresso valor={r.constancia} rotulo="Constância" detalhe={`${r.constancia}% · ${r.diasEstudados14} dias nos últimos 14`} />
          <BarraProgresso valor={r.meta} rotulo="Meta semanal (proporcional ao dia)" detalhe={`${r.meta}% · ${formatarMinutos(r.minutosSemana)}`} />
          <BarraProgresso valor={r.desempenho ?? 0} rotulo="Desempenho" detalhe={r.desempenho === null ? "responda um questionário ou jogue" : `${r.desempenho}%`} />
          <dl className="grid grid-cols-3 gap-3 pt-2 text-center">
            <div className="rounded-xl bg-papel p-3">
              <dt className="text-xs text-tinta-suave">Total estudado</dt>
              <dd className="font-titulo text-xl font-semibold">{formatarMinutos(totalMin)}</dd>
            </div>
            <div className="rounded-xl bg-papel p-3">
              <dt className="text-xs text-tinta-suave">Sequência</dt>
              <dd className="font-titulo text-xl font-semibold">{r.sequencia} dias</dd>
            </div>
            <div className="rounded-xl bg-papel p-3">
              <dt className="text-xs text-tinta-suave">Questionários</dt>
              <dd className="font-titulo text-xl font-semibold">{tentativas.length}</dd>
            </div>
          </dl>
        </section>
      </div>

      {(pior || (menosEstudada && materias.length > 1)) && (
        <section className="cartao border-l-4 border-l-ambar" aria-labelledby="titulo-dicas">
          <h2 id="titulo-dicas" className="font-titulo text-lg font-semibold">
            Onde focar
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {pior && pior.aproveitamento! < 70 && (
              <li>
                <strong>{pior.materia.dados.nome}</strong> tem o menor aproveitamento ({pior.aproveitamento}%). Revise o mapa mental e refaça as questões.
              </li>
            )}
            {menosEstudada && materias.length > 1 && (
              <li>
                <strong>{menosEstudada.materia.dados.nome}</strong> é a matéria com menos tempo de estudo ({formatarMinutos(menosEstudada.minutos)}).
              </li>
            )}
            {r.constancia < 50 && <li>Tente estudar um pouco todos os dias disponíveis: constância pesa mais que maratonas.</li>}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao" aria-labelledby="titulo-horas">
          <h2 id="titulo-horas" className="font-titulo text-lg font-semibold">
            Horas por semana
          </h2>
          <GraficoBarras dados={semanas} titulo="Minutos estudados por semana, últimas 8 semanas" formatar={(v) => formatarMinutos(v)} />
        </section>
        <section className="cartao" aria-labelledby="titulo-acertos">
          <h2 id="titulo-acertos" className="font-titulo text-lg font-semibold">
            Acertos por tentativa
          </h2>
          {historico.length ? (
            <GraficoLinha dados={historico} titulo="Percentual de acertos nas últimas tentativas" />
          ) : (
            <p className="subtitulo mt-2">Responda questionários para ver sua curva de desempenho.</p>
          )}
        </section>
      </div>

      {porMateria.length > 0 && (
        <section className="cartao overflow-x-auto" aria-labelledby="titulo-materias">
          <h2 id="titulo-materias" className="font-titulo text-lg font-semibold">
            Por matéria
          </h2>
          <table className="mt-3 w-full min-w-[480px] text-left">
            <thead>
              <tr className="border-b border-linha text-sm text-tinta-suave">
                <th scope="col" className="py-2">
                  Matéria
                </th>
                <th scope="col">Tempo</th>
                <th scope="col">Questionários</th>
                <th scope="col">Aproveitamento</th>
              </tr>
            </thead>
            <tbody>
              {porMateria.map((m) => (
                <tr key={m.materia.id} className="border-b border-linha last:border-0">
                  <th scope="row" className="py-2 font-semibold">
                    <span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: m.materia.dados.cor }} aria-hidden="true" />
                    {m.materia.dados.nome}
                  </th>
                  <td>{formatarMinutos(m.minutos)}</td>
                  <td>{m.tentativas}</td>
                  <td>{m.aproveitamento === null ? "—" : `${m.aproveitamento}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
