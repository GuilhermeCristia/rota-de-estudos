/** Embaralha uma cópia da lista de forma previsível: a mesma semente dá sempre a mesma ordem. */
export function embaralhar<T>(lista: T[], semente: number): T[] {
  const a = [...lista];
  let s = semente || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
