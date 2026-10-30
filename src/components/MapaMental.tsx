"use client";

import { useMemo, useRef, useState } from "react";
import type { NoMapa } from "@/lib/tipos";

const LARGURA_NO = 210;
const ESPACO_COLUNA = 270;
const ALTURA_LINHA = 19;
const PAD_V = 12;
const ESPACO_V = 14;
const PALETA = ["#5b3df5", "#0e7fa6", "#0b7a53", "#b45309", "#c8102e", "#be185d", "#7c3aed", "#55516f"];

interface NoPosicionado {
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
    const altura = linhas.length * ALTURA_LINHA + PAD_V * 2;
    const filhos = no.filhos ?? [];
    const recolhido = recolhidos.has(caminho);
    const item: NoPosicionado = {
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

export function MapaMental({ raiz, titulo }: { raiz: NoMapa; titulo: string }) {
  const [recolhidos, setRecolhidos] = useState<Set<string>>(new Set());
  const [visao, setVisao] = useState<"mapa" | "lista">("mapa");
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef<SVGSVGElement>(null);
  const { nos, largura, altura } = useMemo(() => layout(raiz, recolhidos), [raiz, recolhidos]);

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
    ["--destaque", "--sobre-destaque", "--tinta", "--superficie", "--papel", "--linha"].forEach((v) => {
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

  const margem = 16;

  return (
    <div className="space-y-3">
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
            <button type="button" className="btn-secundario min-h-9 px-3" onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))} aria-label="Diminuir zoom">
              −
            </button>
            <button type="button" className="btn-secundario min-h-9 px-3" onClick={() => setZoom((z) => Math.min(2, z + 0.15))} aria-label="Aumentar zoom">
              +
            </button>
            <button type="button" className="btn-secundario min-h-9 px-3 text-sm" onClick={() => setRecolhidos(new Set())}>
              Expandir tudo
            </button>
            <button type="button" className="btn-secundario min-h-9 px-3 text-sm" onClick={baixarSvg}>
              Baixar imagem (SVG)
            </button>
          </>
        )}
      </div>

      {visao === "lista" ? (
        <div className="cartao">
          <ListaMapa no={raiz} nivel={1} />
        </div>
      ) : (
        <div className="overflow-auto rounded-2xl border border-linha bg-superficie" style={{ maxHeight: "75vh" }}>
          <svg
            ref={svgRef}
            xmlns="http://www.w3.org/2000/svg"
            width={(largura + margem * 2) * zoom}
            height={(altura + margem * 2) * zoom}
            viewBox={`${-margem} ${-margem} ${largura + margem * 2} ${altura + margem * 2}`}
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
            {nos.map((n) => {
              const raizNo = n.profundidade === 0;
              const ramo = n.profundidade === 1;
              return (
                <g
                  key={n.caminho}
                  transform={`translate(${n.x} ${n.y})`}
                  onClick={n.temFilhos ? () => alternar(n.caminho) : undefined}
                  style={{ cursor: n.temFilhos ? "pointer" : "default" }}
                >
                  <rect
                    width={LARGURA_NO}
                    height={n.altura}
                    rx={raizNo ? 18 : 12}
                    fill={raizNo ? n.cor : ramo ? n.cor : "var(--superficie)"}
                    fillOpacity={raizNo ? 1 : ramo ? 0.14 : 1}
                    stroke={n.cor}
                    strokeWidth={raizNo ? 0 : ramo ? 2 : 1.2}
                  />
                  <text x={12} y={PAD_V + 14} fontSize={raizNo ? 16 : ramo ? 14 : 13} fontWeight={raizNo || ramo ? 700 : 400} fill={raizNo ? "var(--sobre-destaque)" : "var(--tinta)"}>
                    {n.linhas.map((l, i) => (
                      <tspan key={i} x={12} dy={i === 0 ? 0 : ALTURA_LINHA}>
                        {l}
                      </tspan>
                    ))}
                  </text>
                  {n.temFilhos && !raizNo && (
                    <g transform={`translate(${LARGURA_NO - 4} ${n.altura / 2})`}>
                      <circle r={9} fill="var(--superficie)" stroke={n.cor} strokeWidth={1.5} />
                      <text textAnchor="middle" y={4} fontSize={13} fontWeight={700} fill={n.cor}>
                        {n.recolhido ? "+" : "−"}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
      {visao === "mapa" && <p className="text-sm text-tinta-suave">Dica: clique em um tópico para recolher ou expandir seus ramos.</p>}
    </div>
  );
}

function ListaMapa({ no, nivel }: { no: NoMapa; nivel: number }) {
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
