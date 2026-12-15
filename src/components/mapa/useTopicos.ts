"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import * as T from "@/lib/topicos";
import type { ItemTopico } from "@/lib/topicos";

/**
 * Estado da lista de tópicos do editor, com foco nos campos e atalhos de teclado:
 * Enter = novo tópico abaixo · Tab / Shift+Tab = recuar / avançar ·
 * Alt+↑/↓ = mover · ↑/↓ = ir ao tópico anterior/seguinte · Backspace no vazio = apagar.
 */
export function useTopicos(inicial: () => ItemTopico[]) {
  const [itens, setItens] = useState<ItemTopico[]>(inicial);
  const campos = useRef(new Map<string, HTMLInputElement>());

  const focar = (id: string) => requestAnimationFrame(() => campos.current.get(id)?.focus());

  /** Ref de callback para registrar o campo de texto de cada item. */
  const registrarCampo = (id: string) => (el: HTMLInputElement | null) => {
    if (el) campos.current.set(id, el);
    else campos.current.delete(id);
  };

  function mudar(id: string, parcial: Partial<ItemTopico>) {
    setItens((lista) => lista.map((it) => (it.id === id ? { ...it, ...parcial } : it)));
  }

  function inserirDepois(i: number, nivel: number) {
    const novo = T.itemVazio(nivel);
    setItens((lista) => T.inserirDepois(lista, i, novo));
    focar(novo.id);
  }

  function deslocar(i: number, delta: 1 | -1) {
    setItens((lista) => T.deslocar(lista, i, delta));
  }

  function mover(i: number, direcao: 1 | -1) {
    setItens((lista) => T.mover(lista, i, direcao));
    focar(itens[i].id);
  }

  function remover(i: number) {
    const fim = T.fimDoBloco(itens, i);
    if (
      fim - i > 1 &&
      !confirm(`Apagar "${itens[i].texto || "tópico"}" e seus ${fim - i - 1} subtópicos?`)
    )
      return;
    const anterior = itens[i - 1]?.id;
    setItens((lista) => T.removerBloco(lista, i));
    if (anterior) focar(anterior);
  }

  function importar(novos: ItemTopico[]) {
    setItens((lista) => T.juntarImportados(lista, novos));
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>, i: number) {
    const it = itens[i];
    if (e.key === "Enter") {
      e.preventDefault();
      inserirDepois(i, it.nivel);
    } else if (e.key === "Tab") {
      e.preventDefault();
      deslocar(i, e.shiftKey ? -1 : 1);
    } else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      mover(i, e.key === "ArrowUp" ? -1 : 1);
    } else if (e.key === "ArrowUp" && i > 0) {
      e.preventDefault();
      campos.current.get(itens[i - 1].id)?.focus();
    } else if (e.key === "ArrowDown" && i < itens.length - 1) {
      e.preventDefault();
      campos.current.get(itens[i + 1].id)?.focus();
    } else if (e.key === "Backspace" && !it.texto && itens.length > 1) {
      e.preventDefault();
      remover(i);
    }
  }

  return { itens, registrarCampo, mudar, inserirDepois, remover, importar, teclas };
}
