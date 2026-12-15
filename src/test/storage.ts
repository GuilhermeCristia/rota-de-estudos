/** Storage em memória, no lugar do localStorage do navegador nos testes. */
export class StorageEmMemoria implements Storage {
  private dados = new Map<string, string>();
  /** Quando true, setItem lança como o navegador faz com a cota cheia. */
  cheio = false;

  get length() {
    return this.dados.size;
  }
  clear() {
    this.dados.clear();
  }
  getItem(chave: string) {
    return this.dados.get(chave) ?? null;
  }
  key(indice: number) {
    return [...this.dados.keys()][indice] ?? null;
  }
  removeItem(chave: string) {
    this.dados.delete(chave);
  }
  setItem(chave: string, valor: string) {
    if (this.cheio) throw new DOMException("cota excedida", "QuotaExceededError");
    this.dados.set(chave, String(valor));
  }
}
