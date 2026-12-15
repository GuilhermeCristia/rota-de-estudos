"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatarMinutos } from "@/lib/indice";
import { adicionar, remover, useColecao } from "@/lib/store";

const POMODORO = 25 * 60;

export default function EstudarPage() {
  const { itens: materias } = useColecao("materia");
  const { itens: sessoes } = useColecao("sessao");
  const [materiaId, setMateriaId] = useState("");
  const [segundos, setSegundos] = useState(0);
  const [rodando, setRodando] = useState(false);
  const [modoPomodoro, setModoPomodoro] = useState(true);
  const [aviso, setAviso] = useState("");
  const intervalo = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!materiaId && materias.length) setMateriaId(materias[0].id);
  }, [materias, materiaId]);

  useEffect(() => {
    if (!rodando) return;
    intervalo.current = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => {
      if (intervalo.current) clearInterval(intervalo.current);
    };
  }, [rodando]);

  useEffect(() => {
    if (modoPomodoro && rodando && segundos >= POMODORO) {
      setRodando(false);
      setAviso("Pomodoro concluído! Faça uma pausa de 5 minutos e registre a sessão.");
    }
  }, [segundos, modoPomodoro, rodando]);

  const exibido = modoPomodoro ? Math.max(POMODORO - segundos, 0) : segundos;
  const mm = String(Math.floor(exibido / 60)).padStart(2, "0");
  const ss = String(exibido % 60).padStart(2, "0");

  async function registrarTimer() {
    const minutos = Math.round(segundos / 60);
    if (!materiaId || minutos < 1) {
      setAviso("Estude pelo menos 1 minuto antes de registrar.");
      return;
    }
    await adicionar("sessao", { materiaId, minutos, data: new Date().toISOString() });
    setSegundos(0);
    setRodando(false);
    setAviso(`Sessão de ${formatarMinutos(minutos)} registrada.`);
  }

  const nomeMateria = (id: string) => materias.find((m) => m.id === id)?.dados;
  const recentes = [...sessoes].reverse().slice(0, 15);

  if (!materias.length) {
    return (
      <div className="cartao space-y-3">
        <h1 className="titulo-pagina">Estudar</h1>
        <p className="subtitulo">Cadastre suas matérias no plano antes de registrar sessões.</p>
        <Link href="/plano" className="btn-primario">
          Ir para o plano
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Estudar agora</h1>
        <p className="subtitulo mt-1">
          Use o cronômetro ou registre manualmente o tempo estudado. Cada sessão alimenta seu índice
          de evolução.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao space-y-5 text-center" aria-labelledby="titulo-timer">
          <h2 id="titulo-timer" className="font-titulo text-xl font-semibold">
            Cronômetro
          </h2>
          <div>
            <label htmlFor="timer-materia" className="rotulo text-left">
              Matéria
            </label>
            <select
              id="timer-materia"
              className="campo"
              value={materiaId}
              onChange={(e) => setMateriaId(e.target.value)}
            >
              {materias.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.dados.nome}
                </option>
              ))}
            </select>
          </div>
          <p
            className="font-titulo text-7xl font-semibold tabular-nums"
            aria-live="off"
            role="timer"
            aria-label={`${mm} minutos e ${ss} segundos`}
          >
            {mm}:{ss}
          </p>
          <label className="inline-flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={modoPomodoro}
              onChange={(e) => setModoPomodoro(e.target.checked)}
              disabled={rodando}
            />
            Modo Pomodoro (25 min)
          </label>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className="btn-primario min-w-32"
              onClick={() => setRodando((r) => !r)}
            >
              {rodando ? "Pausar" : segundos ? "Continuar" : "Iniciar"}
            </button>
            <button
              type="button"
              className="btn-secundario"
              onClick={registrarTimer}
              disabled={segundos < 60}
            >
              Registrar sessão
            </button>
            <button
              type="button"
              className="btn-perigo"
              onClick={() => {
                setRodando(false);
                setSegundos(0);
              }}
              disabled={!segundos}
            >
              Zerar
            </button>
          </div>
          <p role="status" className="min-h-6 font-semibold text-verde">
            {aviso}
          </p>
        </section>

        <RegistroManual materias={materias.map((m) => ({ id: m.id, nome: m.dados.nome }))} />
      </div>

      <section className="cartao" aria-labelledby="titulo-historico">
        <h2 id="titulo-historico" className="font-titulo text-xl font-semibold">
          Sessões recentes
        </h2>
        {!recentes.length ? (
          <p className="subtitulo mt-2">Nenhuma sessão registrada ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-linha">
            {recentes.map((s) => {
              const m = nomeMateria(s.dados.materiaId);
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: m?.cor ?? "var(--linha)" }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold">{m?.nome ?? "Matéria removida"}</span>
                  <span className="text-tinta-suave">{formatarMinutos(s.dados.minutos)}</span>
                  <span className="text-sm text-tinta-suave">
                    {new Date(s.dados.data).toLocaleDateString("pt-BR")}
                  </span>
                  {s.dados.anotacao && (
                    <span className="w-full text-sm text-tinta-suave sm:w-auto">
                      “{s.dados.anotacao}”
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn-perigo ml-auto min-h-9 px-3 text-sm"
                    onClick={() => remover("sessao", s.id)}
                  >
                    Apagar<span className="sr-only"> sessão de {m?.nome}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function RegistroManual({ materias }: { materias: { id: string; nome: string }[] }) {
  const hoje = new Date().toISOString().slice(0, 10);
  const [materiaId, setMateriaId] = useState(materias[0]?.id ?? "");
  const [minutos, setMinutos] = useState(50);
  const [data, setData] = useState(hoje);
  const [anotacao, setAnotacao] = useState("");
  const [ok, setOk] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!materiaId || minutos < 1) return;
    await adicionar("sessao", {
      materiaId,
      minutos,
      data: new Date(`${data}T12:00:00`).toISOString(),
      anotacao: anotacao.trim() || undefined,
    });
    setAnotacao("");
    setOk(true);
    setTimeout(() => setOk(false), 2500);
  }

  return (
    <form onSubmit={enviar} className="cartao space-y-4" aria-labelledby="titulo-manual">
      <h2 id="titulo-manual" className="font-titulo text-xl font-semibold">
        Registro manual
      </h2>
      <div>
        <label htmlFor="man-materia" className="rotulo">
          Matéria
        </label>
        <select
          id="man-materia"
          className="campo"
          value={materiaId}
          onChange={(e) => setMateriaId(e.target.value)}
        >
          {materias.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="man-min" className="rotulo">
            Minutos
          </label>
          <input
            id="man-min"
            type="number"
            min={1}
            max={720}
            className="campo"
            value={minutos}
            onChange={(e) => setMinutos(Number(e.target.value))}
          />
        </div>
        <div>
          <label htmlFor="man-data" className="rotulo">
            Data
          </label>
          <input
            id="man-data"
            type="date"
            max={hoje}
            className="campo"
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label htmlFor="man-nota" className="rotulo">
          O que estudou? (opcional)
        </label>
        <input
          id="man-nota"
          className="campo"
          placeholder="Ex.: Art. 37 da CF, exercícios 1–20"
          value={anotacao}
          onChange={(e) => setAnotacao(e.target.value)}
        />
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primario">
          Registrar
        </button>
        <span role="status" className="text-sm font-semibold text-verde">
          {ok ? "Sessão registrada!" : ""}
        </span>
      </div>
    </form>
  );
}
