"use client";

import { useState, type FormEvent } from "react";
import { FonteDoMaterial } from "@/components/gerar/FonteDoMaterial";
import {
  AvisoGeracao,
  EscolhaAlvos,
  OpcaoIa,
  TamanhoDoResumo,
} from "@/components/gerar/OpcoesGeracao";
import { useEntradaGerar } from "@/components/gerar/useEntradaGerar";
import { useGeracao } from "@/components/gerar/useGeracao";
import { alternarAlvo, nomesDosAlvos, type Alvos } from "@/lib/geracao";
import { useColecao, usePerfil } from "@/lib/store";
import type { TamanhoResumo } from "@/lib/tipos";

export default function GerarPage() {
  const { perfil } = usePerfil();
  const { itens: materias } = useColecao("materia");
  const [usarIa, setUsarIa] = useState(true);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [textoColado, setTextoColado] = useState("");
  const [titulo, setTitulo] = useState("");
  const [materiaId, setMateriaId] = useState("");
  const [qtd, setQtd] = useState(10);
  const [alvos, setAlvos] = useState<Alvos>({ mapa: true, questoes: true, resumo: false });
  const [tamanhoResumo, setTamanhoResumo] = useState<TamanhoResumo>("medio");
  const { etapa, setEtapa, resultado, gerados, gerar } = useGeracao();
  const { iaDisponivel, iaExigeLogin, deAnexo, setDeAnexo } = useEntradaGerar({
    setAlvos,
    setArquivo,
    setTitulo,
    setMateriaId,
    aoFalharAnexo: () =>
      setEtapa({
        tipo: "erro",
        msg: "Não foi possível carregar o PDF de apoio. Envie o arquivo manualmente.",
      }),
  });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const ok = await gerar({
      arquivo,
      textoColado,
      titulo,
      materiaId,
      qtd,
      alvos,
      tamanhoResumo,
      modo: perfil?.modo,
      usarIa: iaDisponivel && usarIa,
    });
    if (!ok) return;
    setArquivo(null);
    setDeAnexo(null);
    setTextoColado("");
    setTitulo("");
    const campoPdf = document.getElementById("pdf") as HTMLInputElement | null;
    if (campoPdf) campoPdf.value = "";
  }

  const ocupado = etapa.tipo === "lendo" || etapa.tipo === "gerando";

  return (
    <div className="space-y-8">
      <header>
        <h1 id="titulo-envio" className="titulo-pagina">
          Gerar material
        </h1>
        <p className="subtitulo mt-1">
          Envie um PDF (apostila, slides, lei seca) ou cole o texto, e escolha o que criar: mapa
          mental, questionário ou resumo.
        </p>
      </header>

      <form
        onSubmit={enviar}
        className="cartao grid gap-5 lg:grid-cols-2"
        aria-labelledby="titulo-envio"
      >
        <FonteDoMaterial
          arquivo={arquivo}
          deAnexo={deAnexo}
          textoColado={textoColado}
          aoEscolherArquivo={(f) => {
            setArquivo(f);
            setDeAnexo(null);
          }}
          aoTrocarAnexo={() => {
            setArquivo(null);
            setDeAnexo(null);
          }}
          setTextoColado={setTextoColado}
        />
        <div className="space-y-4">
          <EscolhaAlvos alvos={alvos} alternar={(a) => setAlvos((x) => alternarAlvo(x, a))} />
          <div>
            <label htmlFor="titulo" className="rotulo">
              Título (opcional)
            </label>
            <input
              id="titulo"
              className="campo"
              placeholder="Ex.: Atos administrativos"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </div>
          {alvos.resumo && (
            <TamanhoDoResumo tamanho={tamanhoResumo} setTamanho={setTamanhoResumo} />
          )}
          <div className={`grid gap-3 ${alvos.questoes ? "grid-cols-2" : ""}`}>
            <div>
              <label htmlFor="materia" className="rotulo">
                Matéria
              </label>
              <select
                id="materia"
                className="campo"
                value={materiaId}
                onChange={(e) => setMateriaId(e.target.value)}
              >
                <option value="">Sem matéria</option>
                {materias.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.dados.nome}
                  </option>
                ))}
              </select>
            </div>
            {alvos.questoes && (
              <div>
                <label htmlFor="qtd" className="rotulo">
                  Nº de questões
                </label>
                <select
                  id="qtd"
                  className="campo"
                  value={qtd}
                  onChange={(e) => setQtd(Number(e.target.value))}
                >
                  {[10, 15, 20].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <OpcaoIa
            iaDisponivel={iaDisponivel}
            iaExigeLogin={iaExigeLogin}
            usarIa={usarIa}
            setUsarIa={setUsarIa}
            alvos={alvos}
            modo={perfil?.modo}
          />
          <button
            type="submit"
            className="btn-primario w-full"
            disabled={ocupado || (!arquivo && textoColado.trim().length < 50)}
          >
            {etapa.tipo === "lendo"
              ? `Lendo página ${etapa.pagina} de ${etapa.total || "…"}`
              : etapa.tipo === "gerando"
                ? "Gerando…"
                : `Gerar ${nomesDosAlvos(alvos)}`}
          </button>
          <AvisoGeracao etapa={etapa} resultado={resultado} gerados={gerados} />
        </div>
      </form>
    </div>
  );
}
