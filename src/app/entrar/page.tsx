"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/Provedores";
import { getSupabase, supabaseConfigurado } from "@/lib/supabase";

export default function Entrar() {
  const router = useRouter();
  const { sessao } = useAuth();
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mensagem, setMensagem] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!supabaseConfigurado) {
    return (
      <div className="cartao mx-auto max-w-lg space-y-3">
        <h1 className="titulo-pagina">Login indisponível</h1>
        <p className="subtitulo">
          O Supabase ainda não foi configurado neste site. Você pode usar tudo em modo local, com os
          dados salvos neste navegador.
        </p>
        <Link href="/plano" className="btn-primario">
          Continuar sem login
        </Link>
      </div>
    );
  }

  if (sessao) {
    return (
      <div className="cartao mx-auto max-w-lg space-y-3">
        <h1 className="titulo-pagina">Você já entrou</h1>
        <p className="subtitulo">Conectado como {sessao.user.email}.</p>
        <Link href="/painel" className="btn-primario">
          Ir para o painel
        </Link>
      </div>
    );
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const sb = getSupabase()!;
    setEnviando(true);
    setMensagem(null);
    const { error } =
      modo === "entrar"
        ? await sb.auth.signInWithPassword({ email, password: senha })
        : await sb.auth.signUp({
            email,
            password: senha,
            options: { emailRedirectTo: `${window.location.origin}/painel` },
          });
    setEnviando(false);
    if (error) {
      setMensagem({ tipo: "erro", texto: traduzirErro(error.message) });
      return;
    }
    if (modo === "cadastrar") {
      setMensagem({
        tipo: "ok",
        texto:
          "Conta criada! Se o Supabase pedir confirmação, verifique seu e-mail antes de entrar.",
      });
    } else {
      router.push("/painel");
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="titulo-pagina">{modo === "entrar" ? "Entrar" : "Criar conta"}</h1>
      <p className="subtitulo mt-1">
        Seus planos, mapas e resultados sincronizados em qualquer dispositivo.
      </p>

      <form onSubmit={enviar} className="cartao mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="rotulo">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            className="campo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="senha" className="rotulo">
            Senha
          </label>
          <input
            id="senha"
            type="password"
            autoComplete={modo === "entrar" ? "current-password" : "new-password"}
            minLength={6}
            required
            aria-describedby="dica-senha"
            className="campo"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          <p id="dica-senha" className="mt-1 text-sm text-tinta-suave">
            Mínimo de 6 caracteres.
          </p>
        </div>

        <div aria-live="polite">
          {mensagem && (
            <p
              className={`rounded-lg p-3 text-sm ${mensagem.tipo === "erro" ? "bg-vermelho-claro text-vermelho" : "bg-verde-claro text-verde"}`}
            >
              {mensagem.texto}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="btn-primario w-full"
          disabled={enviando || !email || senha.length < 6}
        >
          {enviando ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Criar conta"}
        </button>
        <button
          type="button"
          className="w-full text-sm font-semibold text-destaque underline"
          onClick={() => {
            setModo(modo === "entrar" ? "cadastrar" : "entrar");
            setMensagem(null);
          }}
        >
          {modo === "entrar" ? "Ainda não tem conta? Cadastre-se" : "Já tem conta? Entrar"}
        </button>
      </form>
    </div>
  );
}

function traduzirErro(msg: string) {
  if (/invalid login/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/already registered/i.test(msg)) return "Este e-mail já está cadastrado.";
  if (/email not confirmed/i.test(msg)) return "Confirme seu e-mail antes de entrar.";
  if (/rate limit/i.test(msg))
    return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.";
  return msg;
}
