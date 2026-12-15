"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { PainelAcessibilidade } from "@/components/Cabecalho";
import { FormPerfil } from "@/components/FormPerfil";
import { useAuth, usePreferencias } from "@/components/Provedores";
import { calcularIndice, chaveDia, formatarMinutos, inicioDoDia, rotuloIndice } from "@/lib/indice";
import { listar, useColecao, usePerfil } from "@/lib/store";
import { supabaseConfigurado } from "@/lib/supabase";
import type { TipoRegistro } from "@/lib/tipos";

const SEMANAS_MAPA = 15;

export default function PerfilPage() {
  const { sessao, sair } = useAuth();
  const prefs = usePreferencias();
  const { perfil } = usePerfil();
  const { itens: sessoes } = useColecao("sessao");
  const { itens: tentativas } = useColecao("tentativa");
  const { itens: partidas } = useColecao("partida");
  const { itens: materias } = useColecao("materia");
  const { itens: mapas } = useColecao("mapa");
  const [exportando, setExportando] = useState(false);

  const r = useMemo(
    () => calcularIndice(perfil, sessoes, tentativas, partidas),
    [perfil, sessoes, tentativas, partidas],
  );

  const minutosPorDia = useMemo(() => {
    const m = new Map<string, number>();
    sessoes.forEach((s) =>
      m.set(chaveDia(s.dados.data), (m.get(chaveDia(s.dados.data)) ?? 0) + s.dados.minutos),
    );
    return m;
  }, [sessoes]);

  const melhorSequencia = useMemo(() => {
    const dias = [...minutosPorDia.keys()].sort();
    let melhor = 0;
    let atual = 0;
    let anterior: Date | null = null;
    for (const d of dias) {
      const data = new Date(`${d}T12:00:00`);
      atual =
        anterior && Math.round((data.getTime() - anterior.getTime()) / 86400000) === 1
          ? atual + 1
          : 1;
      melhor = Math.max(melhor, atual);
      anterior = data;
    }
    return melhor;
  }, [minutosPorDia]);

  const totalMin = sessoes.reduce((t, s) => t + s.dados.minutos, 0);
  const totalQuestoes = tentativas.reduce((t, x) => t + x.dados.total, 0);
  const totalAcertos = tentativas.reduce((t, x) => t + x.dados.acertos, 0);
  const media = totalQuestoes ? Math.round((totalAcertos / totalQuestoes) * 100) : null;

  const conquistas = [
    {
      nome: "Primeiro passo",
      desc: "Registre sua primeira sessão de estudo",
      atual: sessoes.length,
      meta: 1,
    },
    { nome: "Semana firme", desc: "Estude 7 dias seguidos", atual: melhorSequencia, meta: 7 },
    {
      nome: "Maratonista",
      desc: "Acumule 20 horas de estudo",
      atual: Math.floor(totalMin / 60),
      meta: 20,
    },
    { nome: "Cartógrafo", desc: "Gere 3 mapas mentais", atual: mapas.length, meta: 3 },
    { nome: "Treino de banca", desc: "Responda 50 questões", atual: totalQuestoes, meta: 50 },
    {
      nome: "Pontaria",
      desc: "Mantenha 80% de acertos (mín. 20 questões)",
      atual: totalQuestoes >= 20 ? (media ?? 0) : 0,
      meta: 80,
    },
    {
      nome: "Hora do jogo",
      desc: "Jogue 10 partidas de mini games",
      atual: partidas.filter((p) => p.dados.jogo !== "flashcards" && p.dados.jogo !== "horta")
        .length,
      meta: 10,
    },
    {
      nome: "Combo de mestre",
      desc: "Faça 15 acertos seguidos em um mini game",
      atual: Math.max(0, ...partidas.map((p) => p.dados.maiorCombo ?? 0)),
      meta: 15,
    },
    {
      nome: "Memória de elefante",
      desc: "Revise 100 flashcards",
      atual: partidas
        .filter((p) => p.dados.jogo === "flashcards" || p.dados.jogo === "horta")
        .reduce((t, p) => t + p.dados.total, 0),
      meta: 100,
    },
  ];
  const desbloqueadas = conquistas.filter((c) => c.atual >= c.meta).length;

  const nome = perfil?.nome || sessao?.user.email?.split("@")[0] || "Estudante";
  const membroDesde = sessao?.user.created_at
    ? new Date(sessao.user.created_at).toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
      })
    : null;

  async function exportar() {
    setExportando(true);
    try {
      const tipos: TipoRegistro[] = [
        "perfil",
        "materia",
        "sessao",
        "mapa",
        "questionario",
        "tentativa",
        "anexo",
        "anotacao",
        "resumo",
        "partida",
        "cartao",
      ];
      const dados = Object.fromEntries(
        await Promise.all(tipos.map(async (t) => [t, await listar(t)] as const)),
      );
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `rota-de-estudos-${chaveDia(new Date())}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="cartao surgir overflow-hidden p-0 sm:p-0" aria-labelledby="titulo-nome">
        <div
          aria-hidden="true"
          className="relative h-28 sm:h-36"
          style={{ background: perfil?.avatarCor ?? "var(--gradiente)" }}
        >
          <svg
            className="absolute inset-0 h-full w-full opacity-30"
            preserveAspectRatio="none"
            viewBox="0 0 400 100"
          >
            <path
              d="M0 80 C 80 20, 140 90, 220 50 S 340 10, 400 30"
              stroke="#fff"
              strokeWidth="2"
              strokeDasharray="2 8"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>
        <div className="flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:px-8">
          <div className="relative z-10 -mt-12 sm:-mt-14">
            <Avatar nome={nome} cor={perfil?.avatarCor} tamanho={104} />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 id="titulo-nome" className="titulo-pagina truncate">
              {nome}
            </h1>
            <p className="flex flex-wrap items-center gap-2 text-tinta-suave">
              <span
                className={`etiqueta ${perfil?.modo === "concurseiro" ? "bg-ambar-claro text-ambar" : "bg-destaque-claro text-destaque-forte"}`}
              >
                {perfil?.modo === "concurseiro" ? "Concurseiro" : "Universitário"}
              </span>
              {perfil?.objetivo && <span>{perfil.objetivo}</span>}
              {membroDesde && <span className="text-sm">· Membro desde {membroDesde}</span>}
            </p>
            {perfil?.bio && <p className="max-w-2xl pt-1">{perfil.bio}</p>}
          </div>
          <Link href="/painel#evolucao" className="btn-secundario shrink-0">
            Ver evolução
          </Link>
        </div>
      </section>

      <section aria-labelledby="titulo-numeros">
        <h2 id="titulo-numeros" className="sr-only">
          Seus números
        </h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            {
              r: "Índice de evolução",
              v: String(r.indice),
              d: rotuloIndice(r.indice),
              cor: "text-destaque",
            },
            {
              r: "Total estudado",
              v: formatarMinutos(totalMin),
              d: `${sessoes.length} sessões`,
              cor: "text-tinta",
            },
            {
              r: "Sequência atual",
              v: `${r.sequencia} ${r.sequencia === 1 ? "dia" : "dias"}`,
              d: `recorde: ${melhorSequencia}`,
              cor: "text-ambar",
            },
            {
              r: "Acertos",
              v: media === null ? "—" : `${media}%`,
              d: `${totalQuestoes} questões`,
              cor: "text-verde",
            },
          ].map((n, i) => (
            <div
              key={n.r}
              className="cartao surgir p-4 sm:p-5"
              style={{ animationDelay: `${80 * (i + 1)}ms` }}
            >
              <dt className="text-sm text-tinta-suave">{n.r}</dt>
              <dd className={`font-titulo text-3xl font-extrabold tracking-tight ${n.cor}`}>
                {n.v}
              </dd>
              <dd className="text-sm text-tinta-suave">{n.d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <MapaAtividade minutosPorDia={minutosPorDia} />

        <section className="cartao" aria-labelledby="titulo-conquistas">
          <div className="flex items-baseline justify-between">
            <h2 id="titulo-conquistas" className="font-titulo text-xl font-bold">
              Conquistas
            </h2>
            <span className="text-sm text-tinta-suave">
              {desbloqueadas} de {conquistas.length}
            </span>
          </div>
          <ul className="mt-4 grid gap-2.5">
            {conquistas.map((c) => {
              const ok = c.atual >= c.meta;
              const pct = Math.min(100, Math.round((c.atual / c.meta) * 100));
              return (
                <li
                  key={c.nome}
                  className={`flex items-center gap-3 rounded-2xl border p-3 ${ok ? "border-destaque/30 bg-destaque-claro" : "border-linha"}`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ok ? "text-white" : "bg-linha text-tinta-suave"}`}
                    style={
                      ok ? { background: "linear-gradient(135deg, #5b3df5, #e8590c)" } : undefined
                    }
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {ok ? (
                        <path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.8z" />
                      ) : (
                        <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" />
                      )}
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="leading-tight font-bold">
                      {c.nome}
                      <span className="sr-only">
                        {ok ? " (desbloqueada)" : ` (${pct}% concluída)`}
                      </span>
                    </p>
                    <p className="text-sm text-tinta-suave">{c.desc}</p>
                    {!ok && (
                      <div
                        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-linha"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: "var(--gradiente)" }}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <FormPerfil titulo="Editar perfil" completo />

        <div className="space-y-6">
          <section className="cartao" aria-labelledby="titulo-pref">
            <h2 id="titulo-pref" className="mb-4 font-titulo text-xl font-bold">
              Preferências
            </h2>
            <PainelAcessibilidade {...prefs} embutido />
          </section>

          <section className="cartao space-y-4" aria-labelledby="titulo-conta">
            <h2 id="titulo-conta" className="font-titulo text-xl font-bold">
              Conta e dados
            </h2>
            {sessao ? (
              <p className="text-sm">
                Conectado como <span className="font-semibold break-all">{sessao.user.email}</span>.
                Seus dados ficam salvos na nuvem.
              </p>
            ) : (
              <p className="text-sm">
                Você está no modo local: os dados ficam só neste navegador.
                {supabaseConfigurado && (
                  <>
                    {" "}
                    <Link href="/entrar" className="font-semibold text-destaque underline">
                      Crie uma conta
                    </Link>{" "}
                    para sincronizar.
                  </>
                )}
              </p>
            )}
            <p className="text-sm text-tinta-suave">
              {materias.length} matérias · {sessoes.length} sessões · {mapas.length} mapas ·{" "}
              {tentativas.length} questionários respondidos
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secundario"
                onClick={exportar}
                disabled={exportando}
              >
                {exportando ? "Preparando…" : "Baixar meus dados"}
              </button>
              {sessao && (
                <button type="button" className="btn-perigo" onClick={sair}>
                  Sair da conta
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/** Calendário de atividade: uma célula por dia, intensidade pelos minutos estudados. */
function MapaAtividade({ minutosPorDia }: { minutosPorDia: Map<string, number> }) {
  const hoje = inicioDoDia(new Date());
  const inicio = new Date(hoje);
  inicio.setDate(inicio.getDate() - inicio.getDay() - (SEMANAS_MAPA - 1) * 7);

  const semanas: { data: Date; min: number }[][] = [];
  for (let s = 0; s < SEMANAS_MAPA; s++) {
    const coluna = [];
    for (let d = 0; d < 7; d++) {
      const data = new Date(inicio);
      data.setDate(inicio.getDate() + s * 7 + d);
      coluna.push({ data, min: data > hoje ? -1 : (minutosPorDia.get(chaveDia(data)) ?? 0) });
    }
    semanas.push(coluna);
  }
  const diasAtivos = semanas.flat().filter((c) => c.min > 0).length;
  const nivel = (m: number) => (m <= 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);
  const opacidades = [0, 0.3, 0.55, 0.8, 1];

  return (
    <section className="cartao" aria-labelledby="titulo-atividade">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-atividade" className="font-titulo text-xl font-bold">
          Atividade
        </h2>
        <span className="text-sm text-tinta-suave">
          {diasAtivos} dias com estudo nas últimas {SEMANAS_MAPA} semanas
        </span>
      </div>
      <div className="mt-4 flex gap-2">
        <div
          className="grid grid-rows-7 gap-1 pr-1 text-[0.65rem] leading-none text-tinta-suave"
          aria-hidden="true"
        >
          {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
            <span key={i} className="flex items-center">
              {d}
            </span>
          ))}
        </div>
        <div
          className="grid flex-1 gap-1"
          style={{ gridTemplateColumns: `repeat(${SEMANAS_MAPA}, minmax(0, 1fr))` }}
          role="img"
          aria-label={`Calendário de atividade: ${diasAtivos} dias com estudo nas últimas ${SEMANAS_MAPA} semanas`}
        >
          {semanas.map((coluna, s) => (
            <div key={s} className="grid grid-rows-7 gap-1">
              {coluna.map((c) => (
                <span
                  key={c.data.toISOString()}
                  title={
                    c.min < 0
                      ? undefined
                      : `${c.data.toLocaleDateString("pt-BR")}: ${c.min ? formatarMinutos(c.min) : "sem estudo"}`
                  }
                  className={`block aspect-square w-full rounded-[5px] ${c.min < 0 ? "opacity-0" : "bg-linha"}`}
                  style={
                    c.min > 0
                      ? {
                          background: `color-mix(in oklab, var(--destaque) ${opacidades[nivel(c.min)] * 100}%, var(--linha))`,
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div
        className="mt-3 flex items-center justify-end gap-1.5 text-xs text-tinta-suave"
        aria-hidden="true"
      >
        Menos
        {opacidades.map((o) => (
          <span
            key={o}
            className="block h-3 w-3 rounded-[4px]"
            style={{ background: `color-mix(in oklab, var(--destaque) ${o * 100}%, var(--linha))` }}
          />
        ))}
        Mais
      </div>
    </section>
  );
}
