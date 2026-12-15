"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { SecaoAnexos } from "@/components/disciplinas/SecaoAnexos";
import { SecaoAnotacoes } from "@/components/disciplinas/SecaoAnotacoes";
import { classeDaProva, conteudoDaDisciplina, provasComDias } from "@/lib/disciplina";
import { dataCurta, textoDias } from "@/lib/plano";
import { useColecao, usePerfil } from "@/lib/store";

export default function DisciplinaPage() {
  const { id } = useParams<{ id: string }>();
  const { perfil } = usePerfil();
  const { itens: materias, carregando } = useColecao("materia");
  const { itens: todosAnexos } = useColecao("anexo");
  const { itens: todasAnotacoes } = useColecao("anotacao");
  const { itens: mapas } = useColecao("mapa");
  const { itens: questionarios } = useColecao("questionario");

  const materia = materias.find((m) => m.id === id);
  const { anexos, anotacoes, nMapas, nQuestionarios } = conteudoDaDisciplina(
    id,
    todosAnexos,
    todasAnotacoes,
    mapas,
    questionarios,
  );

  if (carregando) return <p className="subtitulo">Carregando…</p>;
  if (!materia) {
    return (
      <div className="cartao mx-auto max-w-lg space-y-3 text-center">
        <h1 className="titulo-pagina">Disciplina não encontrada</h1>
        <p className="subtitulo">Ela pode ter sido removida.</p>
        <Link href="/plano" className="btn-primario">
          Voltar ao plano
        </Link>
      </div>
    );
  }

  const concurseiro = perfil?.modo === "concurseiro";
  const provas = provasComDias(materia.dados);

  return (
    <div className="space-y-8">
      <header className="surgir space-y-3">
        <Link href="/plano" className="text-sm font-semibold text-destaque hover:underline">
          ← Plano de estudos
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className="h-5 w-5 shrink-0 rounded-full"
            style={{ background: materia.dados.cor }}
            aria-hidden="true"
          />
          <h1 className="titulo-pagina">{materia.dados.nome}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="etiqueta bg-destaque-claro text-destaque-forte">
            {concurseiro ? "peso" : "prioridade"} {materia.dados.peso}
          </span>
          {!concurseiro &&
            provas.map((p) => (
              <span key={p.data + p.nome} className={`etiqueta ${classeDaProva(p.dias)}`}>
                {p.nome || "Prova"} · {dataCurta(p.data)}
                {p.dias >= 0 && ` · ${textoDias(p.dias)}`}
                {p.dias < 0 && <span className="sr-only"> (já passou)</span>}
              </span>
            ))}
          <span className="etiqueta bg-papel text-tinta-suave">
            {nMapas} {nMapas === 1 ? "mapa mental" : "mapas mentais"} · {nQuestionarios}{" "}
            {nQuestionarios === 1 ? "questionário" : "questionários"}
          </span>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SecaoAnexos materiaId={id} anexos={anexos} />
        <SecaoAnotacoes materiaId={id} anotacoes={anotacoes} anexos={anexos} />
      </div>
    </div>
  );
}
