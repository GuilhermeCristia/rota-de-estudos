"use client";

import { useEffect, useState } from "react";
import { baixarAnexo } from "@/lib/anexos";
import { alvosDaUrl, type Alvos } from "@/lib/geracao";
import { listar } from "@/lib/store";

/**
 * O que vem de fora do formulário: se a IA está disponível, ?alvo=questoes|resumo
 * (vindo de Questionários ou Resumos) e ?anexo=<id> (vindo da página da disciplina).
 */
export function useEntradaGerar(f: {
  setAlvos: (a: Alvos) => void;
  setArquivo: (a: File) => void;
  setTitulo: (t: string) => void;
  setMateriaId: (id: string) => void;
  aoFalharAnexo: () => void;
}) {
  const [iaDisponivel, setIaDisponivel] = useState(false);
  const [deAnexo, setDeAnexo] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setIaDisponivel(Boolean(d.ia)))
      .catch(() => setIaDisponivel(false));
  }, []);

  // Vindo de Questionários ou Resumos: /gerar?alvo=<tipo> já deixa marcado só o que a pessoa queria
  useEffect(() => {
    const alvos = alvosDaUrl(new URLSearchParams(window.location.search).get("alvo"));
    if (alvos) f.setAlvos(alvos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vindo da página da disciplina: /gerar?anexo=<id> já preenche o PDF de apoio
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("anexo");
    if (!id) return;
    (async () => {
      const anexo = (await listar("anexo")).find((a) => a.id === id);
      if (!anexo) return;
      try {
        const blob = await baixarAnexo(anexo.dados);
        f.setArquivo(new File([blob], anexo.dados.nome, { type: "application/pdf" }));
        f.setTitulo(anexo.dados.nome.replace(/\.pdf$/i, ""));
        f.setMateriaId(anexo.dados.materiaId);
        setDeAnexo(anexo.dados.nome);
      } catch {
        f.aoFalharAnexo();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { iaDisponivel, deAnexo, setDeAnexo };
}
