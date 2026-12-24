"use server";

import { cookies } from "next/headers";
import { COOKIE_TOKEN, lerToken } from "../../../acesso/token";
import type { DadosLaudo, ResultadoSalvamento } from "./salvamento";

// Sem número, cria o laudo; com número, atualiza o existente. A validação dos dados é da API.
export async function salvarLaudo(
  numero: number | null,
  dados: DadosLaudo,
): Promise<ResultadoSalvamento> {
  // O valor vem do navegador e entra no caminho da chamada.
  if (numero !== null && !(Number.isSafeInteger(numero) && numero > 0)) {
    return { erro: "inexistente" };
  }

  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  // Sem redirecionar para o login: a tela sairia do ar com o laudo ainda não salvo.
  if (!token || !lerToken(token)) return { erro: "sessao_expirada" };

  const [metodo, caminho] = numero === null ? ["POST", "/laudos"] : ["PUT", `/laudos/${numero}`];
  try {
    const resposta = await fetch(`${process.env.API_URL}${caminho}`, {
      method: metodo,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(dados),
    });
    if (resposta.status === 401) return { erro: "sessao_expirada" };
    if (resposta.status === 404) return { erro: "inexistente" };
    if (!resposta.ok) {
      console.error(`${metodo} /laudos respondeu com status ${resposta.status}`);
      return { erro: resposta.status === 400 || resposta.status === 413 ? "recusado" : "falha" };
    }
    const salvo: { numero: number } = await resposta.json();
    return { numero: salvo.numero };
  } catch {
    // Sem o erro original: os dados do paciente não podem chegar ao log.
    console.error(`Falha ao consultar ${metodo} /laudos`);
    return { erro: "falha" };
  }
}
