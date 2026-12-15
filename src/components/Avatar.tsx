import { CORES_AVATAR } from "@/lib/tipos";

export function iniciais(nome?: string | null) {
  // para e-mail, usa só a parte antes do @ ("guilherme.scutrim@cest.edu.br" → GS)
  const partes = (nome ?? "")
    .split("@")[0]
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (!partes.length) return "?";
  return (
    (partes[0][0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")
  ).toUpperCase();
}

export function Avatar({
  nome,
  cor,
  tamanho = 40,
}: {
  nome?: string | null;
  cor?: string;
  tamanho?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-titulo font-bold text-white ring-2 ring-superficie select-none"
      style={{
        width: tamanho,
        height: tamanho,
        fontSize: tamanho * 0.38,
        background: cor ?? CORES_AVATAR[0],
      }}
    >
      {iniciais(nome)}
    </span>
  );
}
