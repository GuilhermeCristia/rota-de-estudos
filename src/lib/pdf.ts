"use client";

// O pdf.js é carregado do CDN em tempo de execução para não pesar no bundle
// e evitar problemas de empacotamento do worker no Next.js.
const VERSAO = "4.10.38";
const BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${VERSAO}/build`;

interface ItemTexto {
  str: string;
  transform: number[];
  hasEOL?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pdfjs: any = null;

async function carregarPdfjs() {
  if (pdfjs) return pdfjs;
  pdfjs = await import(/* webpackIgnore: true */ `${BASE}/pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${BASE}/pdf.worker.min.mjs`;
  return pdfjs;
}

export async function extrairTextoPdf(
  arquivo: File,
  aoProgredir?: (pagina: number, total: number) => void,
  maxPaginas = 80,
): Promise<string> {
  const lib = await carregarPdfjs();
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  const doc = await lib.getDocument({ data: dados }).promise;
  const total = Math.min(doc.numPages, maxPaginas);
  const paginas: string[] = [];

  for (let n = 1; n <= total; n++) {
    const pagina = await doc.getPage(n);
    const conteudo = await pagina.getTextContent();
    const linhas: string[] = [];
    let linhaAtual = "";
    let yAnterior: number | null = null;
    for (const item of conteudo.items as ItemTexto[]) {
      if (typeof item.str !== "string") continue;
      const y = item.transform?.[5] ?? 0;
      if (yAnterior !== null && Math.abs(y - yAnterior) > 2 && linhaAtual.trim()) {
        linhas.push(linhaAtual.trim());
        linhaAtual = "";
      }
      linhaAtual += item.str;
      if (item.hasEOL) {
        linhas.push(linhaAtual.trim());
        linhaAtual = "";
      }
      yAnterior = y;
    }
    if (linhaAtual.trim()) linhas.push(linhaAtual.trim());
    paginas.push(linhas.filter(Boolean).join("\n"));
    aoProgredir?.(n, total);
  }
  return paginas.join("\n\n");
}
