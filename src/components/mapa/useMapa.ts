"use client";

import { useEffect, useState, type RefObject } from "react";
import { caminhosNivel2ComFilhos } from "@/lib/layoutMapa";
import { contarNos } from "@/lib/mapa";
import type { NoMapa } from "@/lib/tipos";
import { baixarPng, baixarSvg } from "./exportar";

/** Ramos recolhidos; mapas grandes abrem com os sub-ramos profundos recolhidos (revelação progressiva). */
export function useRecolhidos(raiz: NoMapa, compacto: boolean) {
  const [recolhidos, setRecolhidos] = useState<Set<string>>(() =>
    contarNos(raiz) > 30 && !compacto ? caminhosNivel2ComFilhos(raiz) : new Set(),
  );

  function alternar(caminho: string) {
    setRecolhidos((r) => {
      const n = new Set(r);
      if (n.has(caminho)) n.delete(caminho);
      else n.add(caminho);
      return n;
    });
  }

  return { recolhidos, setRecolhidos, alternar };
}

/**
 * Exportação em PNG/SVG. A imagem baixada mostra o mapa inteiro: se há ramos
 * recolhidos, expande e exporta no próximo render.
 */
export function useExportarMapa(
  svgRef: RefObject<SVGSVGElement | null>,
  titulo: string,
  recolhidos: Set<string>,
  setRecolhidos: (s: Set<string>) => void,
) {
  const [exportarPendente, setExportarPendente] = useState<"svg" | "png" | null>(null);

  function exportar(formato: "svg" | "png") {
    if (!svgRef.current) return;
    if (formato === "svg") baixarSvg(svgRef.current, titulo);
    else baixarPng(svgRef.current, titulo);
  }

  function pedirExportacao(formato: "svg" | "png") {
    if (recolhidos.size) {
      setRecolhidos(new Set());
      setExportarPendente(formato);
    } else exportar(formato);
  }

  useEffect(() => {
    if (!exportarPendente || recolhidos.size) return;
    exportar(exportarPendente);
    setExportarPendente(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportarPendente, recolhidos]);

  return pedirExportacao;
}
