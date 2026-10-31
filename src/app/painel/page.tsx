"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Avatar } from "@/components/Avatar";
import { AnelIndice, BarraProgresso } from "@/components/Graficos";
import { calcularIndice, formatarMinutos, rotuloIndice } from "@/lib/indice";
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

  const r = useMemo(() => calcularIndice(perfil, sessoes, tentativas, partidas), [perfil, sessoes, tentativas, partidas]);
  const hoje = new Date().getDay();
  const blocosHoje = useMemo(() => (perfil ? gerarCronograma(perfil, materias)[hoje] ?? [] : []), [perfil, materias, hoje]);
  // concurseiro: a prova do concurso; universitário: a próxima prova entre as disciplinas
  const proxima = useMemo(() => (perfil?.modo === "universitario" ? proximasProvas(materias)[0] ?? null : null), [perfil, materias]);
  const restam = perfil?.modo === "concurseiro" ? diasAte(dataDoConcurso(perfil)) : proxima?.dias ?? null;
  const textoProva = proxima ? `${proxima.materia.dados.nome} (${proxima.nome || "Prova"})` : "a prova";
  const pendentes = questionarios.filter((q) => !tentativas.some((t) => t.dados.questionarioId === q.id));

  if (!carregando && !perfil) {
    return (
      <div className="cartao mx-auto max-w-xl space-y-3 text-center">
        <h1 className="titulo-pagina">Bem-vindo!</h1>
        <p className="subtitulo">Comece criando seu perfil e cadastrando suas matérias. Leva dois minutos.</p>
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
        <div className="min-w-0 flex-1">
          <p className="sobrelinha">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="titulo-pagina">{perfil?.nome ? `Olá, ${perfil.nome.split(" ")[0]}!` : "Seu painel"}</h1>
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
              {restam === 1 ? "dia" : "dias"} para {proxima ? <span className="block truncate">{proxima.materia.dados.nome}</span> : "a prova"}
            </p>
          </div>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <section className="cartao flex flex-col items-center gap-2" aria-labelledby="titulo-indice">
          <h2 id="titulo-indice" className="font-titulo text-lg font-semibold">
            Índice de evolução
          </h2>
          <AnelIndice valor={r.indice} rotulo={rotuloIndice(r.indice)} />
          <Link href="/evolucao" className="text-sm font-semibold text-destaque underline">
            Ver detalhes
          </Link>
        </section>

        <section className="cartao space-y-4" aria-labelledby="titulo-semana">
          <h2 id="titulo-semana" className="font-titulo text-lg font-semibold">
            Esta semana
          </h2>
          <BarraProgresso
            valor={Math.round((r.minutosSemana / ((perfil?.metaHorasSemana || 10) * 60)) * 100)}
            rotulo="Meta de horas"
            detalhe={`${formatarMinutos(r.minutosSemana)} de ${perfil?.metaHorasSemana ?? 10}h`}
          />
          <BarraProgresso valor={r.constancia} rotulo="Constância (14 dias)" detalhe={`${r.diasEstudados14} dias estudados`} />
          <BarraProgresso
            valor={r.desempenho ?? 0}
            rotulo="Acertos (questionários e jogos)"
            detalhe={r.desempenho === null ? "sem tentativas" : `${r.desempenho}%`}
          />
          <p className="text-sm">
            <span className="font-titulo text-2xl font-semibold text-ambar">{r.sequencia}</span>{" "}
            {r.sequencia === 1 ? "dia seguido" : "dias seguidos"} de estudo
          </p>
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
                <li key={i} className="flex items-center gap-3 rounded-lg border-l-4 bg-papel p-3" style={{ borderLeftColor: b.cor }}>
                  <span className="font-semibold">{b.nome}</span>
                  <span className="ml-auto text-sm text-tinta-suave">
                    {b.minutos} min · {b.tipo}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="subtitulo mt-3">
              {materias.length ? "Dia livre no seu plano. Que tal uma revisão leve?" : "Cadastre suas matérias no plano."}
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
                <li key={q.id} className="flex items-center justify-between gap-2 rounded-lg bg-papel p-3">
                  <span className="font-semibold">{q.dados.titulo}</span>
                  <span className="text-sm text-tinta-suave">{q.dados.questoes.length} questões</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="subtitulo mt-3">Nada pendente. Envie um PDF para gerar novas questões.</p>
          )}
          {revisarHoje > 0 && (
            <p className="mt-3 rounded-xl bg-ambar-claro p-3 text-sm">
              <strong>{revisarHoje} flashcards</strong> para revisar hoje.{" "}
              <Link href="/jogos" className="font-semibold underline">
                Revisar agora
              </Link>
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/questionarios" className="btn-secundario min-h-9 text-sm">
              Questionários
            </Link>
            <Link href="/materiais" className="btn-secundario min-h-9 text-sm">
              Enviar PDF
            </Link>
            <Link href="/jogos" className="btn-secundario min-h-9 text-sm">
              Mini games
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
