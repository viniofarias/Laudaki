"use server";

import { cookies } from "next/headers";
import { COOKIE_TOKEN, lerToken } from "../../../acesso/token";
import type { DadosLaudo, ResultadoSalvamento } from "./salvamento";

// Sem número, cria o laudo; com número, atualiza o existente. A validação dos dados é da API.
export async function salvarLaudo(
  numero: number | null,
  dados: DadosLaudo,
): Promise<ResultadoSalvamento> {
  if (numero === null) return enviar("POST", "/laudos", dados);
  if (!numeroValido(numero)) return { erro: "inexistente" };
  return enviar("PUT", `/laudos/${numero}`, dados);
}

// Salva os dados e encerra o laudo, em uma única gravação da API.
export async function exportarLaudo(
  numero: number,
  dados: DadosLaudo,
): Promise<ResultadoSalvamento> {
  if (!numeroValido(numero)) return { erro: "inexistente" };
  return enviar("POST", `/laudos/${numero}/exportacao`, dados);
}

// O valor vem do navegador e entra no caminho da chamada.
function numeroValido(numero: number): boolean {
  return Number.isSafeInteger(numero) && numero > 0;
}

async function enviar(
  metodo: "POST" | "PUT",
  caminho: string,
  dados: DadosLaudo,
): Promise<ResultadoSalvamento> {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  // Sem redirecionar para o login: a tela sairia do ar com o laudo ainda não salvo.
  if (!token || !lerToken(token)) return { erro: "sessao_expirada" };

  try {
    const resposta = await fetch(`${process.env.API_URL}${caminho}`, {
      method: metodo,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(dados),
    });
    if (resposta.status === 401) return { erro: "sessao_expirada" };
    if (resposta.status === 404) return { erro: "inexistente" };
    if (resposta.status === 409) return { erro: "exportado" };
    if (!resposta.ok) {
      console.error(`${metodo} ${caminho} respondeu com status ${resposta.status}`);
      return { erro: resposta.status === 400 || resposta.status === 413 ? "recusado" : "falha" };
    }
    const salvo: { numero: number } = await resposta.json();
    return { numero: salvo.numero };
  } catch {
    // Sem o erro original: os dados do paciente não podem chegar ao log.
    console.error(`Falha ao consultar ${metodo} ${caminho}`);
    return { erro: "falha" };
  }
}
