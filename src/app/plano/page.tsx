"use client";

import { useMemo } from "react";
import { FormPerfil } from "@/components/FormPerfil";
import { CronogramaSemana } from "@/components/plano/CronogramaSemana";
import { ProximasProvas } from "@/components/plano/ProximasProvas";
import { SecaoMaterias } from "@/components/plano/SecaoMaterias";
import {
  dataDoConcurso,
  diasAte,
  fimDoSemestre,
  gerarCronograma,
  proximasProvas,
} from "@/lib/plano";
import { useColecao, usePerfil } from "@/lib/store";

export default function PlanoPage() {
  const { perfil } = usePerfil();
  const { itens: materias } = useColecao("materia");
  const cronograma = useMemo(
    () => (perfil ? gerarCronograma(perfil, materias) : null),
    [perfil, materias],
  );
  const concurseiro = perfil?.modo === "concurseiro";
  const diasConcurso = diasAte(dataDoConcurso(perfil));
  const diasSemestre = diasAte(fimDoSemestre(perfil));
  const provas = useMemo(
    () => (concurseiro ? [] : proximasProvas(materias)),
    [concurseiro, materias],
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Plano de estudos</h1>
        <p className="subtitulo mt-1">
          Defina seu perfil e suas matérias; o cronograma da semana é montado automaticamente.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <FormPerfil titulo="1. Seu perfil" />

        <SecaoMaterias concurseiro={concurseiro} />
      </div>

      {provas.length > 0 && <ProximasProvas provas={provas} />}

      <CronogramaSemana
        cronograma={cronograma}
        concurseiro={concurseiro}
        temPerfil={!!perfil}
        temMaterias={materias.length > 0}
        diasConcurso={diasConcurso}
        diasSemestre={diasSemestre}
        provas={provas}
      />
    </div>
  );
}
