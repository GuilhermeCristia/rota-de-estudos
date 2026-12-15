"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./Provedores";

/**
 * Se a IA pode ser usada agora: o servidor tem chave de IA e Supabase (/api/status) e há login.
 * `exigeLogin` indica que a IA existe, mas a pessoa está no modo local.
 */
export function useIa() {
  const { sessao } = useAuth();
  const [configurada, setConfigurada] = useState(false);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setConfigurada(Boolean(d.ia)))
      .catch(() => setConfigurada(false));
  }, []);

  return { iaDisponivel: configurada && !!sessao, exigeLogin: configurada && !sessao };
}
