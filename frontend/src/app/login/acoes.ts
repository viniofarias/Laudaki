"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { COOKIE_TOKEN, lerToken } from "../../acesso/token";
import { validarLogin } from "./validacao";

const LOGIN_INVALIDO = "E-mail ou senha inválidos.";
const FALHA = "Não foi possível entrar. Tente novamente em instantes.";

// Devolve a mensagem de erro; no sucesso, redireciona.
export async function entrar(_anterior: string | null, formulario: FormData): Promise<string> {
  const email = formulario.get("email");
  const senha = formulario.get("senha");
  if (typeof email !== "string" || typeof senha !== "string") return LOGIN_INVALIDO;
  if (Object.keys(validarLogin({ email, senha })).length > 0) return LOGIN_INVALIDO;

  const token = await solicitarToken(email, senha);
  if (token === "recusado") return LOGIN_INVALIDO;

  const dados = lerToken(token ?? undefined);
  if (!token || !dados) return FALHA;

  (await cookies()).set(COOKIE_TOKEN, token, {
    httpOnly: true,
    sameSite: "lax",
    // Desligado só no ambiente local, que não tem HTTPS.
    secure: process.env.COOKIE_SEGURO !== "false",
    expires: dados.expiraEm,
  });
  redirect("/exames", RedirectType.replace);
}

// `null` indica falha; o detalhe fica no log do servidor, sem os dados enviados.
async function solicitarToken(email: string, senha: string): Promise<string | "recusado" | null> {
  try {
    const resposta = await fetch(`${process.env.API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    });
    if (resposta.status === 401) return "recusado";
    if (!resposta.ok) {
      console.error(`POST /login respondeu com status ${resposta.status}`);
      return null;
    }
    const corpo: { token: string } = await resposta.json();
    return corpo.token;
  } catch {
    console.error("Falha ao consultar POST /login");
    return null;
  }
}
