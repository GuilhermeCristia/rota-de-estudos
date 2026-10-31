"use client";

import { useMemo, useRef, useState } from "react";
import { contarNos, TIPOS_NO } from "@/lib/mapa";
import type { ConexaoMapa, NoMapa, TipoNo } from "@/lib/tipos";

const LARGURA_NO = 220;
const ESPACO_COLUNA = 290;
const ALTURA_LINHA = 19;
const PAD_V = 12;
const ALTURA_SELO = 14;
const ESPACO_V = 14;
const PALETA = ["#5b3df5", "#0e7fa6", "#0b7a53", "#b45309", "#c8102e", "#be185d", "#7c3aed", "#55516f"];

interface NoPosicionado {
  no: NoMapa;
  caminho: string;
  linhas: string[];
  x: number;
  y: number;
  altura: number;
  profundidade: number;
  cor: string;
  temFilhos: boolean;
  recolhido: boolean;
  pai?: NoPosicionado;
}

function quebrarTexto(texto: string, max: number) {
  const palavras = texto.split(/\s+/);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    if ((atual + " " + p).trim().length > max && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = (atual + " " + p).trim();
  }
  if (atual) linhas.push(atual);
  if (linhas.length > 4) return [...linhas.slice(0, 3), linhas[3] + "…"];
  return linhas;
}

function layout(raiz: NoMapa, recolhidos: Set<string>) {
  const nos: NoPosicionado[] = [];
  let cursorY = 0;

  function visitar(no: NoMapa, caminho: string, prof: number, cor: string, pai?: NoPosicionado): NoPosicionado {
    const linhas = quebrarTexto(no.texto, prof === 0 ? 22 : 30);
    const altura = linhas.length * ALTURA_LINHA + PAD_V * 2 + (no.tipo ? ALTURA_SELO : 0);
    const filhos = no.filhos ?? [];
    const recolhido = recolhidos.has(caminho);
    const item: NoPosicionado = {
      no,
      caminho,
      linhas,
      x: prof * ESPACO_COLUNA,
      y: 0,
      altura,
      profundidade: prof,
      cor,
      temFilhos: filhos.length > 0,
      recolhido,
      pai,
    };
    nos.push(item);
    if (filhos.length && !recolhido) {
      const posicionados = filhos.map((f, i) => visitar(f, `${caminho}.${i}`, prof + 1, prof === 0 ? PALETA[i % PALETA.length] : cor, item));
      const primeiro = posicionados[0];
      const ultimo = posicionados[posicionados.length - 1];
      item.y = (primeiro.y + primeiro.altura / 2 + ultimo.y + ultimo.altura / 2) / 2 - altura / 2;
    } else {
      item.y = cursorY;
      cursorY += altura + ESPACO_V;
    }
    return item;
  }

  visitar(raiz, "0", 0, "var(--destaque)");
  const minY = Math.min(...nos.map((n) => n.y));
  nos.forEach((n) => (n.y -= minY));
  const altura = Math.max(...nos.map((n) => n.y + n.altura));
  const largura = Math.max(...nos.map((n) => n.x)) + LARGURA_NO;
  return { nos, largura, altura };
}

/** Caminhos dos ramos principais (para "Só ramos principais"). */
function caminhosNivel1(raiz: NoMapa) {
  return new Set((raiz.filhos ?? []).map((_, i) => `0.${i}`));
}

function caminhosNivel2ComFilhos(raiz: NoMapa) {
  const s = new Set<string>();
  raiz.filhos?.forEach((r, i) => r.filhos?.forEach((f, j) => f.filhos?.length && s.add(`0.${i}.${j}`)));
  return s;
}

function tiposPresentes(no: NoMapa, s = new Set<TipoNo>()) {
  if (no.tipo) s.add(no.tipo);
  no.filhos?.forEach((f) => tiposPresentes(f, s));
  return s;
}

export function MapaMental({
  raiz,
  titulo,
  resumo,
  conexoes = [],
  compacto = false,
}: {
  raiz: NoMapa;
  titulo: string;
  resumo?: string;
  conexoes?: ConexaoMapa[];
  compacto?: boolean; // pré-visualização do editor: sem resumo, legenda e exportação
}) {
  // mapas grandes abrem com os sub-ramos profundos recolhidos (revelação progressiva)
  const [recolhidos, setRecolhidos] = useState<Set<string>>(() => (contarNos(raiz) > 30 && !compacto ? caminhosNivel2ComFilhos(raiz) : new Set()));
  const [visao, setVisao] = useState<"mapa" | "lista">("mapa");
  const [zoom, setZoom] = useState(1);
  const [ajustar, setAjustar] = useState(compacto); // largura do contêiner em vez do tamanho natural
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { nos, largura, altura } = useMemo(() => layout(raiz, recolhidos), [raiz, recolhidos]);
  const tipos = useMemo(() => [...tiposPresentes(raiz)], [raiz]);
  const atual = nos.find((n) => n.caminho === selecionado);

  function alternar(caminho: string) {
    setRecolhidos((r) => {
      const n = new Set(r);
      if (n.has(caminho)) n.delete(caminho);
      else n.add(caminho);
      return n;
    });
  }

  function baixarSvg() {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    const estilo = getComputedStyle(document.documentElement);
    let svg = new XMLSerializer().serializeToString(clone);
    ["--destaque", "--sobre-destaque", "--tinta", "--tinta-suave", "--superficie", "--papel", "--linha"].forEach((v) => {
      svg = svg.replaceAll(`var(${v})`, estilo.getPropertyValue(v).trim() || "#000");
    });
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${titulo.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "mapa-mental"}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // conexões só entre nós visíveis (não recolhidos)
  const porTexto = new Map(nos.map((n) => [n.no.texto, n]));
  const ligacoes = conexoes.flatMap((c) => {
    const de = porTexto.get(c.de);
    const para = porTexto.get(c.para);
    return de && para ? [{ c, de, para }] : [];
  });

  const margem = 16;
  const larguraTotal = largura + (ligacoes.length ? 170 : 0); // espaço para as curvas das conexões
  const trilha = (n?: NoPosicionado): string[] => (n ? [...trilha(n.pai), n.no.texto] : []);

  return (
    <div className="space-y-3">
      {!compacto && resumo && (
        <p className="rounded-2xl border-l-4 border-destaque bg-destaque-claro px-4 py-3 text-sm leading-relaxed">
          <span className="font-bold">Resumo: </span>
          {resumo}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Opções do mapa mental">
        <div className="inline-flex rounded-xl border border-linha p-1" role="group" aria-label="Forma de visualização">
          {(["mapa", "lista"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={visao === v}
              onClick={() => setVisao(v)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${visao === v ? "bg-destaque text-sobre-destaque" : ""}`}
            >
              {v === "mapa" ? "Mapa" : "Lista (leitor de tela)"}
            </button>
          ))}
        </div>
        {visao === "mapa" && (
          <>
            <button type="button" className="btn-secundario min-h-9 px-3" onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))} aria-label="Diminuir zoom">
              −
            </button>
            <button type="button" className="btn-secundario min-h-9 px-3" onClick={() => setZoom((z) => Math.min(2, z + 0.15))} aria-label="Aumentar zoom">
              +
            </button>
            <button type="button" className="btn-secundario min-h-9 px-3 text-sm" onClick={() => setRecolhidos(new Set())}>
              Expandir tudo
            </button>
            <button type="button" className="btn-secundario min-h-9 px-3 text-sm" onClick={() => setRecolhidos(caminhosNivel1(raiz))}>
              Só ramos principais
            </button>
            <button
              type="button"
              aria-pressed={ajustar}
              className={`${ajustar ? "btn-primario" : "btn-secundario"} min-h-9 px-3 text-sm`}
              onClick={() => {
                setAjustar((v) => !v);
                setZoom(1);
              }}
            >
              Ajustar à tela
            </button>
            {!compacto && (
              <button type="button" className="btn-secundario min-h-9 px-3 text-sm" onClick={baixarSvg}>
                Baixar imagem (SVG)
              </button>
            )}
          </>
        )}
      </div>

      {!compacto && tipos.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-suave" aria-label="Legenda dos tipos de nó">
          {tipos.map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: TIPOS_NO[t].cor }} aria-hidden="true" />
              {TIPOS_NO[t].rotulo}
            </li>
          ))}
          {conexoes.length > 0 && (
            <li className="flex items-center gap-1.5">
              <svg width="18" height="6" aria-hidden="true">
                <line x1="0" y1="3" x2="18" y2="3" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
              </svg>
              Conexão entre ramos
            </li>
          )}
        </ul>
      )}

      {visao === "lista" ? (
        <div className="cartao">
          <ListaMapa no={raiz} nivel={1} />
          {conexoes.length > 0 && (
            <div className="mt-4 border-t border-linha pt-3">
              <p className="font-bold">Conexões entre ramos</p>
              <ul className="mt-1 list-disc space-y-1 pl-6">
                {conexoes.map((c, i) => (
                  <li key={i}>
                    {c.de} <em>{c.rotulo}</em> {c.para}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className={`grid gap-3 ${atual && !compacto ? "lg:grid-cols-[1fr_18rem]" : ""}`}>
          <div className="overflow-auto rounded-2xl border border-linha bg-superficie" style={{ maxHeight: compacto ? "60vh" : "75vh" }}>
            <svg
              ref={svgRef}
              xmlns="http://www.w3.org/2000/svg"
              width={ajustar ? `${100 * zoom}%` : (larguraTotal + margem * 2) * zoom}
              height={ajustar ? undefined : (altura + margem * 2) * zoom}
              viewBox={`${-margem} ${-margem} ${larguraTotal + margem * 2} ${altura + margem * 2}`}
              className="mapa-svg"
              role="img"
              aria-label={`Mapa mental: ${titulo}. Use a visualização em lista para navegar pelo conteúdo com leitor de tela.`}
              fontFamily="system-ui, sans-serif"
            >
              {nos
                .filter((n) => n.pai)
                .map((n) => {
                  const p = n.pai!;
                  const x1 = p.x + LARGURA_NO;
                  const y1 = p.y + p.altura / 2;
                  const x2 = n.x;
                  const y2 = n.y + n.altura / 2;
                  const mx = (x1 + x2) / 2;
                  return (
                    <path
                      key={`l-${n.caminho}`}
                      d={`M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={n.cor}
                      strokeWidth={n.profundidade === 1 ? 3 : 1.8}
                      strokeOpacity={0.8}
                    />
                  );
                })}

              {ligacoes.map(({ c, de, para }, i) => {
                // curva tracejada pela lateral direita dos dois nós, com o rótulo no meio
                const x1 = de.x + LARGURA_NO;
                const y1 = de.y + de.altura / 2;
                const x2 = para.x + LARGURA_NO;
                const y2 = para.y + para.altura / 2;
                const bojo = Math.max(x1, x2) + 50 + Math.min(Math.abs(y2 - y1) / 6, 90);
                const mx = (x1 + x2) / 2 + (bojo - (x1 + x2) / 2) * 0.75;
                const my = (y1 + y2) / 2;
                return (
                  <g key={`c-${i}`}>
                    <path
                      d={`M${x1} ${y1} C${bojo} ${y1}, ${bojo} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke="var(--tinta-suave)"
                      strokeWidth={1.4}
                      strokeDasharray="5 4"
                      markerEnd="url(#seta)"
                    />
                    <text x={mx} y={my} textAnchor="middle" fontSize={11} fontStyle="italic" fill="var(--tinta-suave)" stroke="var(--superficie)" strokeWidth={4} paintOrder="stroke">
                      {c.rotulo}
                    </text>
                  </g>
                );
              })}
              <defs>
                <marker id="seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill="var(--tinta-suave)" />
                </marker>
              </defs>

              {nos.map((n) => {
                const raizNo = n.profundidade === 0;
                const ramo = n.profundidade === 1;
                const tipo = n.no.tipo ? TIPOS_NO[n.no.tipo] : null;
                const ativo = selecionado === n.caminho;
                const topoTexto = PAD_V + 14 + (tipo ? ALTURA_SELO : 0);
                return (
                  <g
                    key={n.caminho}
                    transform={`translate(${n.x} ${n.y})`}
                    onClick={() => setSelecionado(ativo ? null : n.caminho)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelecionado(ativo ? null : n.caminho);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${n.no.texto}${tipo ? `, ${tipo.rotulo}` : ""}${n.no.detalhe ? ", tem explicação" : ""}`}
                    style={{ cursor: "pointer", outline: "none" }}
                  >
                    <rect
                      width={LARGURA_NO}
                      height={n.altura}
                      rx={raizNo ? 18 : 12}
                      fill={raizNo ? n.cor : ramo ? n.cor : "var(--superficie)"}
                      fillOpacity={raizNo ? 1 : ramo ? 0.14 : 1}
                      stroke={ativo ? "var(--tinta)" : n.cor}
                      strokeWidth={ativo ? 2.5 : raizNo ? 0 : ramo ? 2 : 1.2}
                    />
                    {tipo && (
                      <>
                        <rect x={0} y={0} width={5} height={n.altura} rx={2.5} fill={tipo.cor} />
                        <text x={14} y={PAD_V + 9} fontSize={9.5} fontWeight={700} letterSpacing={0.6} fill={tipo.cor}>
                          {tipo.simbolo} {tipo.rotulo.toUpperCase()}
                        </text>
                      </>
                    )}
                    <text
                      x={14}
                      y={topoTexto}
                      fontSize={raizNo ? 16 : ramo ? 14 : 13}
                      fontWeight={raizNo || ramo ? 700 : 400}
                      fill={raizNo ? "var(--sobre-destaque)" : "var(--tinta)"}
                    >
                      {n.linhas.map((l, i) => (
                        <tspan key={i} x={14} dy={i === 0 ? 0 : ALTURA_LINHA}>
                          {l}
                        </tspan>
                      ))}
                    </text>
                    {n.no.detalhe && !raizNo && <circle cx={LARGURA_NO - 12} cy={10} r={3} fill={n.cor} aria-hidden="true" />}
                    {n.temFilhos && !raizNo && (
                      <g
                        transform={`translate(${LARGURA_NO} ${n.altura / 2})`}
                        onClick={(e) => {
                          e.stopPropagation();
                          alternar(n.caminho);
                        }}
                        style={{ cursor: "pointer" }}
                      >
                        <circle r={10} fill="var(--superficie)" stroke={n.cor} strokeWidth={1.5} />
                        <text textAnchor="middle" y={4.5} fontSize={14} fontWeight={700} fill={n.cor}>
                          {n.recolhido ? "+" : "−"}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {atual && !compacto && (
            <aside className="cartao space-y-2 self-start p-4 sm:p-5" aria-live="polite" aria-label="Detalhe do tópico selecionado">
              <p className="text-xs text-tinta-suave">{trilha(atual.pai).join(" › ") || "Tema central"}</p>
              {atual.no.tipo && (
                <span className="etiqueta text-white" style={{ background: TIPOS_NO[atual.no.tipo].cor }}>
                  {TIPOS_NO[atual.no.tipo].rotulo}
                </span>
              )}
              <p className="font-titulo text-lg font-bold leading-snug">{atual.no.texto}</p>
              {atual.no.detalhe ? <p className="text-sm leading-relaxed">{atual.no.detalhe}</p> : <p className="text-sm text-tinta-suave">Sem explicação para este tópico.</p>}
              {atual.temFilhos && (
                <button type="button" className="btn-secundario min-h-9 w-full text-sm" onClick={() => alternar(atual.caminho)}>
                  {atual.recolhido ? "Mostrar subtópicos" : "Recolher subtópicos"}
                </button>
              )}
              <button type="button" className="w-full text-sm font-semibold text-destaque underline" onClick={() => setSelecionado(null)}>
                Fechar
              </button>
            </aside>
          )}
        </div>
      )}
      {visao === "mapa" && !compacto && (
        <p className="text-sm text-tinta-suave">Clique em um tópico para ver a explicação; use o botão + / − para recolher ou expandir.</p>
      )}
    </div>
  );
}

function Selo({ tipo }: { tipo?: TipoNo }) {
  if (!tipo) return null;
  return (
    <span className="etiqueta ml-2 px-2 py-0 align-middle text-[0.7rem] text-white" style={{ background: TIPOS_NO[tipo].cor }}>
      {TIPOS_NO[tipo].rotulo}
    </span>
  );
}

function ListaMapa({ no, nivel }: { no: NoMapa; nivel: number }) {
  const detalhe = no.detalhe && <span className="mt-0.5 block text-sm text-tinta-suave">{no.detalhe}</span>;
  if (nivel === 1) {
    return (
      <div>
        <p className="font-titulo text-xl font-semibold">{no.texto}</p>
        {no.filhos?.length ? (
          <ul className="mt-3 space-y-3">
            {no.filhos.map((f, i) => (
              <li key={i}>
                <ListaMapa no={f} nivel={2} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }
  return (
    <div className={nivel === 2 ? "border-l-4 border-destaque pl-3" : ""}>
      <span className={nivel === 2 ? "font-bold" : ""}>{no.texto}</span>
      <Selo tipo={no.tipo} />
      {detalhe}
      {no.filhos?.length ? (
        <ul className="mt-1 list-disc space-y-1 pl-6">
          {no.filhos.map((f, i) => (
            <li key={i}>
              <ListaMapa no={f} nivel={nivel + 1} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
