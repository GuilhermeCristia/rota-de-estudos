"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { MapaMental } from "@/components/MapaMental";
import { gerarMapaLocal } from "@/lib/gerador";
import { gerarQuestoesLocal } from "@/lib/questoes";
import { extrairTextoPdf } from "@/lib/pdf";
import { baixarAnexo } from "@/lib/anexos";
import { adicionar, listar, remover, useColecao, usePerfil } from "@/lib/store";
import type { NoMapa, Questao } from "@/lib/tipos";

type Etapa = { tipo: "ocioso" } | { tipo: "lendo"; pagina: number; total: number } | { tipo: "gerando" } | { tipo: "erro"; msg: string };

export default function MateriaisPage() {
  const { perfil } = usePerfil();
  const { itens: materias } = useColecao("materia");
  const { itens: mapas } = useColecao("mapa");
  const [iaDisponivel, setIaDisponivel] = useState(false);
  const [usarIa, setUsarIa] = useState(true);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [textoColado, setTextoColado] = useState("");
  const [titulo, setTitulo] = useState("");
  const [materiaId, setMateriaId] = useState("");
  const [qtd, setQtd] = useState(10);
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "ocioso" });
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<string>("");

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setIaDisponivel(Boolean(d.ia)))
      .catch(() => setIaDisponivel(false));
  }, []);

  useEffect(() => {
    if (!selecionado && mapas.length) setSelecionado(mapas[mapas.length - 1].id);
  }, [mapas, selecionado]);

  // Vindo da página da disciplina: /materiais?anexo=<id> já preenche o PDF de apoio
  const [deAnexo, setDeAnexo] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("anexo");
    if (!id) return;
    (async () => {
      const anexo = (await listar("anexo")).find((a) => a.id === id);
      if (!anexo) return;
      try {
        const blob = await baixarAnexo(anexo.dados);
        setArquivo(new File([blob], anexo.dados.nome, { type: "application/pdf" }));
        setTitulo(anexo.dados.nome.replace(/\.pdf$/i, ""));
        setMateriaId(anexo.dados.materiaId);
        setDeAnexo(anexo.dados.nome);
      } catch {
        setEtapa({ tipo: "erro", msg: "Não foi possível carregar o PDF de apoio. Envie o arquivo manualmente." });
      }
    })();
  }, []);

  async function gerar(e: FormEvent) {
    e.preventDefault();
    setResultado("");
    try {
      let texto = textoColado.trim();
      if (arquivo) {
        setEtapa({ tipo: "lendo", pagina: 0, total: 0 });
        texto = await extrairTextoPdf(arquivo, (pagina, total) => setEtapa({ tipo: "lendo", pagina, total }));
      }
      if (texto.replace(/\s/g, "").length < 200) {
        setEtapa({
          tipo: "erro",
          msg: "Encontramos pouco texto. Se o PDF for digitalizado (imagem), cole o texto manualmente ou use um PDF com texto selecionável.",
        });
        return;
      }
      const nome = titulo.trim() || arquivo?.name.replace(/\.pdf$/i, "") || "Material de estudo";
      setEtapa({ tipo: "gerando" });

      let raiz: NoMapa | null = null;
      let questoes: Questao[] = [];
      let origem: "ia" | "local" = "local";
      let avisoIa = "";

      if (iaDisponivel && usarIa) {
        avisoIa = " A IA não respondeu agora, então usamos a geração automática.";
        try {
          const r = await fetch("/api/gerar", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ texto, titulo: nome, quantidade: qtd, modo: perfil?.modo }),
          });
          const d = await r.json();
          if (r.ok && d.mapa?.texto) {
            raiz = d.mapa;
            questoes = (d.questoes ?? []).filter(
              (q: Questao) => q.enunciado && Array.isArray(q.alternativas) && q.alternativas.length >= 2 && q.correta >= 0 && q.correta < q.alternativas.length
            );
            origem = "ia";
            avisoIa = "";
          } else if (r.status === 429) {
            avisoIa = " A cota gratuita da IA acabou por hoje, então usamos a geração automática.";
          }
        } catch {
          /* cai na geração local */
        }
      }

      if (!raiz) {
        raiz = gerarMapaLocal(texto, nome);
        questoes = gerarQuestoesLocal(texto, qtd, perfil?.modo);
      } else if (questoes.length < qtd) {
        // a IA devolveu menos que o pedido: completa com o gerador local
        questoes = [...questoes, ...gerarQuestoesLocal(texto, qtd - questoes.length, perfil?.modo)];
      }
      questoes = questoes.slice(0, qtd);

      const idMapa = await adicionar("mapa", { titulo: nome, materiaId: materiaId || undefined, origem, raiz });
      if (questoes.length) {
        await adicionar("questionario", { titulo: nome, materiaId: materiaId || undefined, origem, questoes });
      }
      setSelecionado(idMapa);
      setEtapa({ tipo: "ocioso" });
      setResultado(
        `Mapa mental criado${questoes.length ? ` e questionário com ${questoes.length} questões salvo` : ""}${origem === "ia" ? " (com IA)" : ""}.` +
          avisoIa +
          (questoes.length < qtd ? ` O material rendeu ${questoes.length} das ${qtd} questões pedidas; materiais mais longos ou com definições e listas geram mais.` : "")
      );
      setArquivo(null);
      setDeAnexo(null);
      setTextoColado("");
      setTitulo("");
      const campoPdf = document.getElementById("pdf") as HTMLInputElement | null;
      if (campoPdf) campoPdf.value = "";
    } catch (err) {
      console.error(err);
      setEtapa({ tipo: "erro", msg: "Não foi possível ler este PDF. Verifique se ele não está protegido por senha." });
    }
  }

  const mapaAtual = mapas.find((m) => m.id === selecionado);
  const ocupado = etapa.tipo === "lendo" || etapa.tipo === "gerando";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Mapas mentais</h1>
        <p className="subtitulo mt-1">Envie um PDF (apostila, slides, lei seca) para gerar um mapa mental e um questionário.</p>
      </header>

      <form onSubmit={gerar} className="cartao grid gap-5 lg:grid-cols-2" aria-labelledby="titulo-envio">
        <h2 id="titulo-envio" className="font-titulo text-xl font-semibold lg:col-span-2">
          Novo material
        </h2>
        <div className="space-y-4">
          <div>
            <label htmlFor="pdf" className="rotulo">
              Arquivo PDF
            </label>
            <input
              id="pdf"
              type="file"
              accept="application/pdf"
              className="campo file:mr-3 file:rounded-lg file:border-0 file:bg-destaque-claro file:px-3 file:py-1 file:font-semibold"
              onChange={(e) => {
                setArquivo(e.target.files?.[0] ?? null);
                setDeAnexo(null);
              }}
              aria-describedby="dica-pdf"
            />
            {deAnexo && arquivo && (
              <p className="mt-2 flex items-center gap-2 rounded-xl bg-destaque-claro px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  Usando o material de apoio <strong>{deAnexo}</strong>
                </span>
                <button
                  type="button"
                  className="font-semibold text-destaque underline"
                  onClick={() => {
                    setArquivo(null);
                    setDeAnexo(null);
                  }}
                >
                  Trocar
                </button>
              </p>
            )}
            <p id="dica-pdf" className="mt-1 text-sm text-tinta-suave">
              O PDF é lido no seu navegador. Até 80 páginas.
            </p>
          </div>
          <div>
            <label htmlFor="texto" className="rotulo">
              …ou cole o texto
            </label>
            <textarea id="texto" rows={4} className="campo" value={textoColado} onChange={(e) => setTextoColado(e.target.value)} disabled={!!arquivo} />
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <label htmlFor="titulo" className="rotulo">
              Título (opcional)
            </label>
            <input id="titulo" className="campo" placeholder="Ex.: Atos administrativos" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="materia" className="rotulo">
                Matéria
              </label>
              <select id="materia" className="campo" value={materiaId} onChange={(e) => setMateriaId(e.target.value)}>
                <option value="">Sem matéria</option>
                {materias.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.dados.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="qtd" className="rotulo">
                Nº de questões
              </label>
              <select id="qtd" className="campo" value={qtd} onChange={(e) => setQtd(Number(e.target.value))}>
                {[10, 15, 20].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>
          {iaDisponivel ? (
            <label className="flex items-start gap-3 rounded-xl bg-destaque-claro p-3">
              <input type="checkbox" className="mt-1 h-5 w-5" checked={usarIa} onChange={(e) => setUsarIa(e.target.checked)} />
              <span>
                <span className="block font-semibold">Usar IA</span>
                <span className="text-sm text-tinta-suave">Mapas e questões mais elaborados{perfil?.modo === "concurseiro" ? ", no estilo das bancas" : ""}.</span>
              </span>
            </label>
          ) : (
            <p className="rounded-xl bg-papel p-3 text-sm text-tinta-suave">
              Geração automática pelo conteúdo do PDF (títulos e termos-chave). Configure a IA para resultados mais elaborados.
            </p>
          )}
          <button type="submit" className="btn-primario w-full" disabled={ocupado || (!arquivo && textoColado.trim().length < 50)}>
            {etapa.tipo === "lendo"
              ? `Lendo página ${etapa.pagina} de ${etapa.total || "…"}`
              : etapa.tipo === "gerando"
                ? "Gerando mapa e questões…"
                : "Gerar mapa mental e questionário"}
          </button>
          <div aria-live="polite">
            {etapa.tipo === "erro" && <p className="rounded-lg bg-vermelho-claro p-3 text-sm text-vermelho">{etapa.msg}</p>}
            {resultado && (
              <p className="rounded-lg bg-verde-claro p-3 text-sm text-verde">
                {resultado}{" "}
                <Link href="/questionarios" className="font-semibold underline">
                  Responder agora
                </Link>
              </p>
            )}
          </div>
        </div>
      </form>

      {mapas.length > 0 && (
        <section aria-labelledby="titulo-meus-mapas" className="space-y-4">
          <h2 id="titulo-meus-mapas" className="font-titulo text-2xl font-semibold">
            Meus mapas
          </h2>
          <ul className="flex flex-wrap gap-2">
            {[...mapas].reverse().map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={selecionado === m.id}
                  onClick={() => setSelecionado(m.id)}
                  className={selecionado === m.id ? "btn-primario min-h-9 text-sm" : "btn-secundario min-h-9 text-sm"}
                >
                  {m.dados.titulo}
                  {m.dados.origem === "ia" && <span className="text-xs opacity-80">· IA</span>}
                </button>
              </li>
            ))}
          </ul>
          {mapaAtual && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">{mapaAtual.dados.titulo}</h3>
                <button
                  type="button"
                  className="btn-perigo min-h-9 text-sm"
                  onClick={() => {
                    if (confirm("Apagar este mapa mental?")) {
                      remover("mapa", mapaAtual.id);
                      setSelecionado(null);
                    }
                  }}
                >
                  Apagar mapa
                </button>
              </div>
              <MapaMental key={mapaAtual.id} raiz={mapaAtual.dados.raiz} titulo={mapaAtual.dados.titulo} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
