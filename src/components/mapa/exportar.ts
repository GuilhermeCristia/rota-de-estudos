import { nomeDeArquivo } from "@/lib/layoutMapa";

// cores do tema claro (globals.css), usadas na imagem baixada em qualquer tema
const PALETA_EXPORTACAO: Record<string, string> = {
  "--destaque": "#5b3df5",
  "--sobre-destaque": "#ffffff",
  "--tinta": "#16132b",
  "--tinta-suave": "#55516f",
  "--superficie": "#ffffff",
  "--papel": "#f6f5fb",
  "--linha": "#e3e0f0",
};

/**
 * SVG para download: sempre na paleta clara (o arquivo é aberto em visualizadores
 * com fundo branco e impresso), com fundo próprio e no tamanho real, sem zoom.
 */
export function svgParaExportar(svg: SVGSVGElement) {
  const [x, y, largura, altura] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("width", String(largura));
  clone.setAttribute("height", String(altura));
  clone.removeAttribute("class");
  clone.querySelectorAll("[data-so-tela]").forEach((el) => el.remove()); // botões +/− e marcadores só fazem sentido na tela
  const fundo = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  Object.entries({ x, y, width: largura, height: altura, fill: "#ffffff" }).forEach(([k, v]) =>
    fundo.setAttribute(k, String(v)),
  );
  clone.insertBefore(fundo, clone.firstChild);
  let texto = new XMLSerializer().serializeToString(clone);
  for (const [variavel, cor] of Object.entries(PALETA_EXPORTACAO))
    texto = texto.replaceAll(`var(${variavel})`, cor);
  return { texto, largura, altura };
}

function baixar(blob: Blob, titulo: string, extensao: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeDeArquivo(titulo, extensao);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function baixarSvg(svg: SVGSVGElement, titulo: string) {
  baixar(new Blob([svgParaExportar(svg).texto], { type: "image/svg+xml" }), titulo, "svg");
}

/** PNG em 2x (nítido em telas de alta densidade e na impressão), limitado para não estourar o canvas. */
export function baixarPng(svg: SVGSVGElement, titulo: string) {
  const { texto, largura, altura } = svgParaExportar(svg);
  const escala = Math.min(2, 16000 / Math.max(largura, altura));
  const img = new Image();
  const url = URL.createObjectURL(new Blob([texto], { type: "image/svg+xml" }));
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(largura * escala);
    canvas.height = Math.round(altura * escala);
    const ctx = canvas.getContext("2d")!;
    ctx.scale(escala, escala);
    ctx.drawImage(img, 0, 0, largura, altura);
    URL.revokeObjectURL(url);
    canvas.toBlob((png) => png && baixar(png, titulo, "png"), "image/png");
  };
  img.src = url;
}
