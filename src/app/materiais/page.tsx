"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { EditorMapa } from "@/components/EditorMapa";
import { MapaMental } from "@/components/MapaMental";
import { contarNos, gerarMapaLocal, type MapaGerado } from "@/lib/mapa";
import { gerarQuestoesLocal } from "@/lib/questoes";
import { gerarResumoLocal, TAMANHOS } from "@/lib/resumo";
import { extrairTextoPdf } from "@/lib/pdf";
import { baixarAnexo } from "@/lib/anexos";
import { adicionar, listar, remover, useColecao, usePerfil } from "@/lib/store";
import type { MapaMental as Mapa, Questao, Registro, Resumo, TamanhoResumo } from "@/lib/tipos";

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
  const [alvos, setAlvos] = useState({ mapa: true, questoes: true, resumo: false });
  const [tamanhoResumo, setTamanhoResumo] = useState<TamanhoResumo>("medio");
  const [gerados, setGerados] = useState({ questoes: false, resumo: false }); // links do resultado
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "ocioso" });
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<string>("");
  const [editando, setEditando] = useState<Registro<Mapa> | "novo" | null>(null);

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

      // mapa e questões em chamadas separadas e paralelas (cada uma com instruções próprias);
      // se uma parte falhar, só ela cai na geração local
      const pedirIa = async (alvo: "mapa" | "questoes" | "resumo") => {
        const r = await fetch("/api/gerar", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ texto, titulo: nome, quantidade: qtd, modo: perfil?.modo, alvo, tamanho: tamanhoResumo }),
        });
        if (!r.ok) throw r.status;
        return r.json();
      };
      const usar = iaDisponivel && usarIa;
      const { mapa: querMapa, questoes: querQuestoes, resumo: querResumo } = alvos;
      const naoPedido = Promise.reject<never>(null);
      naoPedido.catch(() => undefined);
      const [rMapa, rQuestoes, rResumo] = await Promise.allSettled([
        usar && querMapa ? pedirIa("mapa") : naoPedido,
        usar && querQuestoes ? pedirIa("questoes") : naoPedido,
        usar && querResumo ? pedirIa("resumo") : naoPedido,
      ]);

      let mapa: MapaGerado | null = null;
      let origemMapa: "ia" | "local" = "local";
      if (querMapa) {
        if (rMapa.status === "fulfilled" && rMapa.value.mapa?.texto) {
          mapa = { raiz: rMapa.value.mapa, resumo: rMapa.value.resumo, conexoes: rMapa.value.conexoes };
          origemMapa = "ia";
        } else mapa = gerarMapaLocal(texto, nome);
      }

      let questoes: Questao[] = [];
      let origemQuestoes: "ia" | "local" = "local";
      if (querQuestoes) {
        if (rQuestoes.status === "fulfilled") {
          questoes = (rQuestoes.value.questoes ?? []).filter(
            (q: Questao) => q.enunciado && Array.isArray(q.alternativas) && q.alternativas.length >= 2 && q.correta >= 0 && q.correta < q.alternativas.length
          );
          if (questoes.length) origemQuestoes = "ia";
        }
        // a IA devolveu menos que o pedido (ou falhou): completa com o gerador local
        if (questoes.length < qtd) questoes = [...questoes, ...gerarQuestoesLocal(texto, qtd - questoes.length, perfil?.modo)];
        questoes = questoes.slice(0, qtd);
      }

      let resumo: Omit<Resumo, "materiaId"> | null = null;
      if (querResumo) resumo = rResumo.status === "fulfilled" && rResumo.value.resumo ? rResumo.value.resumo : gerarResumoLocal(texto, nome, tamanhoResumo);

      const partes = [
        { pediu: querMapa, ia: origemMapa === "ia" },
        { pediu: querQuestoes, ia: origemQuestoes === "ia" },
        { pediu: querResumo, ia: resumo?.origem === "ia" },
      ].filter((p) => p.pediu);
      const comIa = partes.some((p) => p.ia);
      const faltouIa = usar && partes.some((p) => !p.ia);
      const cota = [rMapa, rQuestoes, rResumo].some((r) => r.status === "rejected" && r.reason === 429);
      const avisoIa = faltouIa
        ? cota
          ? " A cota gratuita da IA acabou por hoje, então parte do material usou a geração automática."
          : " A IA não respondeu a tudo agora, então parte do material usou a geração automática."
        : "";

      const feitos: string[] = [];
      const vinculo = { titulo: nome, materiaId: materiaId || undefined };
      if (mapa) {
        const idMapa = await adicionar("mapa", { ...vinculo, origem: origemMapa, ...mapa });
        setSelecionado(idMapa);
        feitos.push("mapa mental");
      }
      if (questoes.length) {
        await adicionar("questionario", { ...vinculo, origem: origemQuestoes, questoes });
        feitos.push(`questionário com ${questoes.length} questões`);
      }
      if (resumo) {
        await adicionar("resumo", { ...resumo, ...vinculo });
        feitos.push(`resumo ${TAMANHOS[resumo.tamanho].rotulo.toLowerCase()}`);
      }
      const lista = feitos.length > 1 ? `${feitos.slice(0, -1).join(", ")} e ${feitos[feitos.length - 1]}` : feitos[0];
      setEtapa({ tipo: "ocioso" });
      setGerados({ questoes: questoes.length > 0, resumo: !!resumo });
      setResultado(
        (lista ? `Pronto: ${lista}${comIa ? " (com IA)" : ""}.` : "Não foi possível gerar questões com este material.") +
          avisoIa +
          (querQuestoes && questoes.length < qtd
            ? ` O material rendeu ${questoes.length} das ${qtd} questões pedidas; materiais mais longos ou com definições e listas geram mais.`
            : "")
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

  // pelo menos uma opção de "O que gerar" fica marcada
  function alternarAlvo(alvo: keyof typeof alvos) {
    setAlvos((a) => {
      const novo = { ...a, [alvo]: !a[alvo] };
      return novo.mapa || novo.questoes || novo.resumo ? novo : a;
    });
  }
  const escolhidos = [alvos.mapa && "mapa mental", alvos.questoes && "questionário", alvos.resumo && "resumo"].filter(Boolean) as string[];
  const nomesAlvos = escolhidos.length > 1 ? `${escolhidos.slice(0, -1).join(", ")} e ${escolhidos[escolhidos.length - 1]}` : escolhidos[0];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="titulo-pagina">Mapas mentais</h1>
        <p className="subtitulo mt-1">Envie um PDF (apostila, slides, lei seca) para gerar mapa mental, questionário e resumo.</p>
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
          <fieldset>
            <legend className="rotulo">O que gerar</legend>
            <div className="grid grid-cols-3 gap-1 rounded-2xl border border-linha p-1">
              {(
                [
                  ["mapa", "Mapa mental"],
                  ["questoes", "Questionário"],
                  ["resumo", "Resumo"],
                ] as const
              ).map(([valor, rotulo]) => (
                <label
                  key={valor}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-sm font-semibold transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--foco)] ${
                    alvos[valor] ? "bg-destaque text-sobre-destaque" : "hover:bg-destaque-claro"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={alvos[valor]}
                    onChange={() => alternarAlvo(valor)}
                  />
                  <span aria-hidden="true">{alvos[valor] ? "✓" : "+"}</span>
                  {rotulo}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="titulo" className="rotulo">
              Título (opcional)
            </label>
            <input id="titulo" className="campo" placeholder="Ex.: Atos administrativos" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          {alvos.resumo && (
            <fieldset>
              <legend className="rotulo">Tamanho do resumo</legend>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TAMANHOS) as TamanhoResumo[]).map((t) => (
                  <label
                    key={t}
                    className={`cursor-pointer rounded-xl border-2 px-2 py-1.5 text-center transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--foco)] ${
                      tamanhoResumo === t ? "border-destaque bg-destaque-claro" : "border-linha hover:border-destaque/50"
                    }`}
                  >
                    <input type="radio" name="tamanho-resumo" className="sr-only" checked={tamanhoResumo === t} onChange={() => setTamanhoResumo(t)} />
                    <span className="block text-sm font-bold">{TAMANHOS[t].rotulo}</span>
                    <span className="block text-xs text-tinta-suave">{TAMANHOS[t].descricao}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className={`grid gap-3 ${alvos.questoes ? "grid-cols-2" : ""}`}>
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
            {alvos.questoes && (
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
            )}
          </div>
          {iaDisponivel ? (
            <label className="flex items-start gap-3 rounded-xl bg-destaque-claro p-3">
              <input type="checkbox" className="mt-1 h-5 w-5" checked={usarIa} onChange={(e) => setUsarIa(e.target.checked)} />
              <span>
                <span className="block font-semibold">Usar IA</span>
                <span className="text-sm text-tinta-suave">
                  {[
                    alvos.mapa && "mapa com explicações e conexões",
                    alvos.questoes && `questões${perfil?.modo === "concurseiro" ? " no estilo das bancas" : " mais elaboradas"}`,
                    alvos.resumo && "resumo escrito com as próprias palavras",
                  ]
                    .filter(Boolean)
                    .join(", ")
                    .replace(/^./, (c) => c.toUpperCase())}
                  .
                </span>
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
                ? "Gerando…"
                : `Gerar ${nomesAlvos}`}
          </button>
          <div aria-live="polite">
            {etapa.tipo === "erro" && <p className="rounded-lg bg-vermelho-claro p-3 text-sm text-vermelho">{etapa.msg}</p>}
            {resultado && (
              <p className="rounded-lg bg-verde-claro p-3 text-sm text-verde">
                {resultado}{" "}
                {gerados.questoes && (
                  <Link href="/questionarios" className="mr-3 font-semibold underline">
                    Responder agora
                  </Link>
                )}
                {gerados.resumo && (
                  <Link href="/resumos" className="font-semibold underline">
                    Ler o resumo
                  </Link>
                )}
              </p>
            )}
          </div>
        </div>
      </form>

      {editando ? (
        <EditorMapa
          key={editando === "novo" ? "novo" : editando.id}
          existente={editando === "novo" ? undefined : editando}
          aoFechar={(id) => {
            setEditando(null);
            if (id) setSelecionado(id);
          }}
        />
      ) : (
        <section aria-labelledby="titulo-meus-mapas" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="titulo-meus-mapas" className="font-titulo text-2xl font-semibold">
              Meus mapas
            </h2>
            <button type="button" className="btn-secundario" onClick={() => setEditando("novo")}>
              + Criar mapa do zero
            </button>
          </div>
          {mapas.length === 0 && (
            <p className="subtitulo">Nenhum mapa ainda. Gere um a partir de um PDF ou crie o seu do zero.</p>
          )}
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
                  {m.dados.origem !== "local" && <span className="text-xs opacity-80">· {m.dados.origem === "ia" ? "IA" : "seu"}</span>}
                </button>
              </li>
            ))}
          </ul>
          {mapaAtual && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">{mapaAtual.dados.titulo}</h3>
                  <p className="text-sm text-tinta-suave">
                    {contarNos(mapaAtual.dados.raiz) - 1} tópicos
                    {mapaAtual.dados.editadoEm && ` · editado em ${new Date(mapaAtual.dados.editadoEm).toLocaleDateString("pt-BR")}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-secundario min-h-9 text-sm" onClick={() => setEditando(mapaAtual)}>
                    Editar
                  </button>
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
                    Apagar
                  </button>
                </div>
              </div>
              <MapaMental
                key={mapaAtual.id + (mapaAtual.dados.editadoEm ?? "")}
                raiz={mapaAtual.dados.raiz}
                titulo={mapaAtual.dados.titulo}
                resumo={mapaAtual.dados.resumo}
                conexoes={mapaAtual.dados.conexoes}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
