"use client";

import { adicionar, listar, remover } from "./store";
import { getSupabase } from "./supabase";
import type { Anexo, Registro } from "./tipos";

/*
 * PDFs de apoio das disciplinas. Com login, o arquivo vai para o bucket privado
 * `materiais` do Supabase Storage (pasta = id do usuário); sem login, fica no
 * IndexedDB do navegador. Os metadados são registros `anexo` na camada de dados.
 */

export const BUCKET = "materiais";
export const TAMANHO_MAXIMO = 25 * 1024 * 1024;

const BANCO_IDB = "rota-estudos-arquivos";
const LOJA_IDB = "arquivos";

function abrirIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BANCO_IDB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(LOJA_IDB);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb<T>(
  modo: IDBTransactionMode,
  operacao: (loja: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await abrirIdb();
  return new Promise((resolve, reject) => {
    const req = operacao(db.transaction(LOJA_IDB, modo).objectStore(LOJA_IDB));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function usuarioId() {
  const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.user.id ?? null;
}

function novoId() {
  return crypto.randomUUID();
}

export function formatarTamanho(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/** Valida e envia um PDF; devolve uma mensagem de erro em português ou null. */
export async function enviarAnexo(arquivo: File, materiaId: string): Promise<string | null> {
  if (arquivo.type !== "application/pdf" && !/\.pdf$/i.test(arquivo.name))
    return `"${arquivo.name}" não é um PDF.`;
  if (arquivo.size > TAMANHO_MAXIMO)
    return `"${arquivo.name}" passa de ${formatarTamanho(TAMANHO_MAXIMO)}.`;

  const uid = await usuarioId();
  const sb = getSupabase();
  let caminho: string;
  if (sb && uid) {
    caminho = `${uid}/${materiaId}/${novoId()}.pdf`;
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(caminho, arquivo, { contentType: "application/pdf" });
    if (error) {
      return /bucket not found/i.test(error.message)
        ? "O armazenamento de arquivos ainda não foi configurado no Supabase (rode a parte de Storage do supabase/schema.sql)."
        : `Não foi possível enviar "${arquivo.name}": ${error.message}`;
    }
  } else {
    caminho = novoId();
    try {
      await idb("readwrite", (loja) => loja.put(arquivo, caminho));
    } catch {
      return "Este navegador não permitiu guardar o arquivo (armazenamento cheio ou bloqueado).";
    }
  }
  await adicionar("anexo", {
    materiaId,
    nome: arquivo.name,
    tamanho: arquivo.size,
    local: !(sb && uid),
    caminho,
  });
  return null;
}

export async function baixarAnexo(anexo: Anexo): Promise<Blob> {
  if (anexo.local) {
    const blob = await idb<Blob | undefined>("readonly", (loja) => loja.get(anexo.caminho));
    if (!blob) throw new Error("Arquivo não encontrado neste navegador.");
    return blob;
  }
  const { data, error } = await getSupabase()!.storage.from(BUCKET).download(anexo.caminho);
  if (error || !data) throw new Error(error?.message ?? "Falha ao baixar o arquivo.");
  return data;
}

/** Abre o PDF numa nova aba. A aba é aberta antes do download para não ser barrada pelo bloqueador de pop-ups. */
export async function abrirAnexo(anexo: Anexo) {
  const aba = window.open("", "_blank");
  try {
    const blob = await baixarAnexo(anexo);
    const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
    if (aba) aba.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    aba?.close();
    throw e;
  }
}

export async function removerAnexo(registro: Registro<Anexo>) {
  const a = registro.dados;
  if (a.local) await idb("readwrite", (loja) => loja.delete(a.caminho)).catch(() => undefined);
  else await getSupabase()?.storage.from(BUCKET).remove([a.caminho]);
  await remover("anexo", registro.id);
}

/** Remove a disciplina junto com seus PDFs e anotações. */
export async function removerMateria(materiaId: string) {
  const [anexos, anotacoes] = await Promise.all([listar("anexo"), listar("anotacao")]);
  for (const a of anexos.filter((x) => x.dados.materiaId === materiaId)) await removerAnexo(a);
  for (const n of anotacoes.filter((x) => x.dados.materiaId === materiaId))
    await remover("anotacao", n.id);
  await remover("materia", materiaId);
}
