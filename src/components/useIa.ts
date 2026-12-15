"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./Provedores";

/**
 * Se a IA pode ser usada agora: o servidor tem chave de IA (/api/status) e, quando há Supabase,
 * a pessoa entrou na conta. Sem Supabase não há contas: a chave basta.
 * `exigeLogin` indica que a IA existe, mas a pessoa está no modo local.
 */
export function useIa() {
  const { sessao } = useAuth();
  const [status, setStatus] = useState({ ia: false, exigeLogin: true });

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setStatus({ ia: Boolean(d.ia), exigeLogin: d.exigeLogin !== false }))
      .catch(() => setStatus({ ia: false, exigeLogin: true }));
  }, []);

  const precisaLogin = status.exigeLogin && !sessao;
  return { iaDisponivel: status.ia && !precisaLogin, exigeLogin: status.ia && precisaLogin };
}
