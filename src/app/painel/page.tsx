"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Avatar } from "@/components/Avatar";
import { AnelIndice, BarraProgresso, GraficoBarras, GraficoLinha } from "@/components/Graficos";
import {
  calcularIndice,
  desempenhoPorMateria,
  formatarMinutos,
  minutosPorSemana,
  rotuloIndice,
} from "@/lib/indice";
import { cartaoPendente } from "@/lib/jogos";
import { dataDoConcurso, diasAte, gerarCronograma, proximasProvas, textoDias } from "@/lib/plano";
import { useColecao, usePerfil } from "@/lib/store";
import { DIAS_SEMANA } from "@/lib/tipos";

export default function PainelPage() {
  const { perfil, carregando } = usePerfil();
  const { itens: materias } = useColecao("materia");
  const { itens: sessoes } = useColecao("sessao");
  const { itens: tentativas } = useColecao("tentativa");
  const { itens: partidas } = useColecao("partida");
  const { itens: questionarios } = useColecao("questionario");
  const { itens: cartoes } = useColecao("cartao");
  const revisarHoje = cartoes.filter((c) => cartaoPendente(c.dados)).length;

  const r = useMemo(
    () => calcularIndice(perfil, sessoes, tentativas, partidas),
    [perfil, sessoes, tentativas, partidas],
  );
  const hoje = new Date().getDay();
  const blocosHoje = useMemo(
    () => (perfil ? (gerarCronograma(perfil, materias)[hoje] ?? []) : []),
    [perfil, materias, hoje],
  );
  // concurseiro: a prova do concurso; universitário: a próxima prova entre as disciplinas
  const proxima = useMemo(
    () => (perfil?.modo === "universitario" ? (proximasProvas(materias)[0] ?? null) : null),
    [perfil, materias],
  );
  const restam =
    perfil?.modo === "concurseiro" ? diasAte(dataDoConcurso(perfil)) : (proxima?.dias ?? null);
  const textoProva = proxima
    ? `${proxima.materia.dados.nome} (${proxima.nome || "Prova"})`
    : "a prova";
  const pendentes = questionarios.filter(
    (q) => !tentativas.some((t) => t.dados.questionarioId === q.id),
  );

  const semanas = useMemo(() => minutosPorSemana(sessoes, 8), [sessoes]);
  const porMateria = useMemo(
    () => desempenhoPorMateria(materias, tentativas, sessoes),
    [materias, tentativas, sessoes],
  );
  const historico = useMemo(
    () =>
      [...tentativas]
        .sort((a, b) => a.dados.data.localeCompare(b.dados.data))
        .slice(-20)
        .map((t) => ({
          rotulo: new Date(t.dados.data).toLocaleDateString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
          }),
          valor: Math.round((t.dados.acertos / t.dados.total) * 100),
        })),
    [tentativas],
  );
  const totalMin = sessoes.reduce((t, s) => t + s.dados.minutos, 0);
  const pior = porMateria
    .filter((m) => m.aproveitamento !== null)
    .sort((a, b) => a.aproveitamento! - b.aproveitamento!)[0];
  const menosEstudada = [...porMateria].sort((a, b) => a.minutos - b.minutos)[0];
  const dicaPior = pior && pior.aproveitamento! < 70;
  const dicaTempo = menosEstudada && materias.length > 1;
  const dicaConstancia = r.constancia < 50;

  if (!carregando && !perfil) {
    return (
      <div className="cartao mx-auto max-w-xl space-y-3 text-center">
        <h1 className="titulo-pagina">Bem-vindo!</h1>
        <p className="subtitulo">
          Comece criando seu perfil e cadastrando suas matérias. Leva dois minutos.
        </p>
        <Link href="/plano" className="btn-primario">
          Criar meu plano
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="surgir flex flex-wrap items-center gap-4">
        <Avatar nome={perfil?.nome} cor={perfil?.avatarCor} tamanho={56} />
        {/* base mínima: em tela estreita a contagem de dias desce de linha em vez de espremer o nome */}
        <div className="min-w-0 flex-1 basis-56">
          <p className="sobrelinha">
            {new Date().toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <h1 className="titulo-pagina">
            {perfil?.nome ? `Olá, ${perfil.nome.split(" ")[0]}!` : "Seu painel"}
          </h1>
          <p className="subtitulo">
            {perfil?.objetivo ? `${perfil.objetivo} · ` : ""}
            {restam !== null && restam >= 0
              ? `${proxima ? "Próxima prova: " : ""}${textoProva} ${textoDias(restam)}`
              : "Mantenha a constância, um dia de cada vez."}
          </p>
        </div>
        {restam !== null && restam >= 0 && (
          <div className="cartao max-w-48 rounded-2xl px-5 py-3 text-center">
            <p className="font-titulo text-3xl font-extrabold text-ambar">{restam}</p>
            <p className="text-xs font-semibold text-tinta-suave">
              {restam === 1 ? "dia" : "dias"} para{" "}
              {proxima ? (
                <span className="block truncate">{proxima.materia.dados.nome}</span>
              ) : (
                "a prova"
              )}
            </p>
          </div>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <section
          className="cartao flex flex-col items-center gap-2"
          aria-labelledby="titulo-indice"
        >
          <h2 id="titulo-indice" className="font-titulo text-lg font-semibold">
            Índice de evolução
          </h2>
          <AnelIndice valor={r.indice} rotulo={rotuloIndice(r.indice)} />
          <a href="#evolucao" className="text-sm font-semibold text-destaque underline">
            Ver gráficos
          </a>
        </section>

        <section className="cartao space-y-4" aria-labelledby="titulo-semana">
          <div>
            <h2 id="titulo-semana" className="font-titulo text-lg font-semibold">
              O que forma o seu índice
            </h2>
            <p className="text-sm text-tinta-suave">
              Constância (35%), meta semanal (30%) e acertos nos questionários e mini games (35%).
            </p>
          </div>
          <BarraProgresso
            valor={r.constancia}
            rotulo="Constância"
            detalhe={`${r.constancia}% · ${r.diasEstudados14} ${r.diasEstudados14 === 1 ? "dia" : "dias"} nos últimos 14`}
          />
          {/* o índice usa a meta proporcional ao dia da semana: na terça, ninguém precisa já ter feito tudo */}
          <BarraProgresso
            valor={r.meta}
            rotulo="Meta semanal (proporcional ao dia)"
            detalhe={`${r.meta}% · ${formatarMinutos(r.minutosSemana)} de ${perfil?.metaHorasSemana ?? 10}h`}
          />
          <BarraProgresso
            valor={r.desempenho ?? 0}
            rotulo="Acertos"
            detalhe={
              r.desempenho === null ? "responda um questionário ou jogue" : `${r.desempenho}%`
            }
          />
          <dl className="grid grid-cols-3 gap-3 pt-2 text-center">
            <div className="rounded-xl bg-papel p-3">
              <dt className="text-xs text-tinta-suave">Total estudado</dt>
              <dd className="font-titulo text-xl font-semibold">{formatarMinutos(totalMin)}</dd>
            </div>
            <div className="rounded-xl bg-papel p-3">
              <dt className="text-xs text-tinta-suave">Sequência</dt>
              <dd className="font-titulo text-xl font-semibold">
                {r.sequencia} {r.sequencia === 1 ? "dia" : "dias"}
              </dd>
            </div>
            <div className="rounded-xl bg-papel p-3">
              <dt className="text-xs text-tinta-suave">Questionários feitos</dt>
              <dd className="font-titulo text-xl font-semibold">{tentativas.length}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao" aria-labelledby="titulo-hoje">
          <div className="flex items-center justify-between">
            <h2 id="titulo-hoje" className="font-titulo text-lg font-semibold">
              Hoje · {DIAS_SEMANA[hoje]}
            </h2>
            <Link href="/estudar" className="btn-primario min-h-9 text-sm">
              Começar
            </Link>
          </div>
          {blocosHoje.length ? (
            <ul className="mt-3 space-y-2">
              {blocosHoje.map((b, i) => (
                <li
                  key={i}
                  className="flex items-center gap-3 rounded-lg border-l-4 bg-papel p-3"
                  style={{ borderLeftColor: b.cor }}
                >
                  <span className="font-semibold">{b.nome}</span>
                  <span className="ml-auto text-sm text-tinta-suave">
                    {b.minutos} min · {b.tipo}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="subtitulo mt-3">
              {materias.length
                ? "Dia livre no seu plano. Que tal uma revisão leve?"
                : "Cadastre suas matérias no plano."}
            </p>
          )}
        </section>

        <section className="cartao" aria-labelledby="titulo-pendentes">
          <h2 id="titulo-pendentes" className="font-titulo text-lg font-semibold">
            Questionários pendentes
          </h2>
          {pendentes.length ? (
            <ul className="mt-3 space-y-2">
              {pendentes.slice(0, 5).map((q) => (
                <li
                  key={q.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-papel p-3"
                >
                  <span className="font-semibold">{q.dados.titulo}</span>
                  <span className="text-sm text-tinta-suave">
                    {q.dados.questoes.length} questões
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="subtitulo mt-3">Nada pendente. Envie um PDF para gerar novas questões.</p>
          )}
          {revisarHoje > 0 && (
            <p className="mt-3 rounded-xl bg-ambar-claro p-3 text-sm">
              <strong>
                {revisarHoje} {revisarHoje === 1 ? "flashcard" : "flashcards"}
              </strong>{" "}
              para revisar hoje.{" "}
              <Link href="/jogos" className="font-semibold underline">
                Revisar agora
              </Link>
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/questionarios" className="btn-secundario min-h-9 text-sm">
              Questionários
            </Link>
            <Link href="/gerar" className="btn-secundario min-h-9 text-sm">
              Enviar PDF
            </Link>
            <Link href="/jogos" className="btn-secundario min-h-9 text-sm">
              Mini games
            </Link>
          </div>
        </section>
      </div>

      <div id="evolucao" className="scroll-mt-24 space-y-6">
        <h2 className="font-titulo text-2xl font-bold">Sua evolução</h2>

        {(dicaPior || dicaTempo || dicaConstancia) && (
          <section className="cartao border-l-4 border-l-ambar" aria-labelledby="titulo-dicas">
            <h3 id="titulo-dicas" className="font-titulo text-lg font-semibold">
              Onde focar
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {dicaPior && (
                <li>
                  <strong>{pior.materia.dados.nome}</strong> tem o menor aproveitamento (
                  {pior.aproveitamento}%). Revise o mapa mental e refaça as questões.
                </li>
              )}
              {dicaTempo && (
                <li>
                  <strong>{menosEstudada.materia.dados.nome}</strong> é a matéria com menos tempo de
                  estudo ({formatarMinutos(menosEstudada.minutos)}).
                </li>
              )}
              {dicaConstancia && (
                <li>
                  Tente estudar um pouco todos os dias disponíveis: constância pesa mais que
                  maratonas.
                </li>
              )}
            </ul>
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="cartao" aria-labelledby="titulo-horas">
            <h3 id="titulo-horas" className="font-titulo text-lg font-semibold">
              Horas por semana
            </h3>
            <GraficoBarras
              dados={semanas}
              titulo="Minutos estudados por semana, últimas 8 semanas"
              formatar={(v) => formatarMinutos(v)}
            />
          </section>
          <section className="cartao" aria-labelledby="titulo-acertos">
            <h3 id="titulo-acertos" className="font-titulo text-lg font-semibold">
              Acertos por tentativa
            </h3>
            {historico.length ? (
              <GraficoLinha
                dados={historico}
                titulo="Percentual de acertos nas últimas tentativas"
              />
            ) : (
              <p className="subtitulo mt-2">
                Responda questionários para ver sua curva de desempenho.
              </p>
            )}
          </section>
        </div>

        {porMateria.length > 0 && (
          <section className="cartao overflow-x-auto" aria-labelledby="titulo-materias">
            <h3 id="titulo-materias" className="font-titulo text-lg font-semibold">
              Por matéria
            </h3>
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
                      <span
                        className="mr-2 inline-block h-3 w-3 rounded-full"
                        style={{ background: m.materia.dados.cor }}
                        aria-hidden="true"
                      />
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
    </div>
  );
}
