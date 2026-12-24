"use server";

import { cookies } from "next/headers";
import { COOKIE_TOKEN, lerToken } from "../../acesso/token";
import { NAO_AUTENTICADO } from "../exames/exames";
import {
  consultarLaudos,
  type Filtros,
  type ResultadoConsulta,
  type ResultadoExclusao,
} from "./laudos";

// Server Action: os filtros vão no corpo da requisição, fora do endereço da página.
export async function buscarLaudos(filtros: Filtros, pagina: number): Promise<ResultadoConsulta> {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token || !lerToken(token)) return NAO_AUTENTICADO;
  return consultarLaudos(filtros, pagina, token);
}

export async function excluirLaudo(numero: number): Promise<ResultadoExclusao> {
  // O valor vem do navegador e entra no caminho da chamada.
  if (!(Number.isSafeInteger(numero) && numero > 0)) return "inexistente";

  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token || !lerToken(token)) return NAO_AUTENTICADO;

  try {
    const resposta = await fetch(`${process.env.API_URL}/laudos/${numero}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resposta.status === 401) return NAO_AUTENTICADO;
    if (resposta.status === 404) return "inexistente";
    if (resposta.ok) return "excluido";
    console.error(`DELETE /laudos/${numero} respondeu com status ${resposta.status}`);
  } catch {
    console.error(`Falha ao consultar DELETE /laudos/${numero}`);
  }
  return null;
}
