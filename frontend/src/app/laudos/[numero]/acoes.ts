"use server";

import { cookies } from "next/headers";
import { COOKIE_TOKEN, lerToken } from "../../../acesso/token";
import type { LaudoAberto } from "../../exames/[identificador]/salvamento";
import { buscarTemplate, NAO_AUTENTICADO, type TemplateExame } from "../../exames/exames";

export type ResultadoAbertura =
  | { laudo: LaudoAberto; exame: TemplateExame }
  | "inexistente"
  | "exportado"
  | typeof NAO_AUTENTICADO
  // Falha.
  | null;

export async function abrirLaudo(numero: number): Promise<ResultadoAbertura> {
  // O valor vem do navegador e entra no caminho da chamada.
  if (!(Number.isSafeInteger(numero) && numero > 0)) return "inexistente";

  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token || !lerToken(token)) return NAO_AUTENTICADO;

  const laudo = await consultarLaudo(numero, token);
  if (laudo === null || typeof laudo === "string") return laudo;
  // Só o aviso: a tela não mostra o laudo, então os dados do paciente não vão ao navegador.
  if (laudo.exportado) return "exportado";

  const exame = await buscarTemplate(laudo.tipoExame, token);
  if (exame === NAO_AUTENTICADO) return NAO_AUTENTICADO;
  // Laudo sem o template do exame é falha do sistema, e não laudo inexistente.
  if (exame === null || exame === "inexistente") return null;
  return { laudo, exame };
}

type LaudoConsultado = LaudoAberto & { exportado: boolean };

async function consultarLaudo(
  numero: number,
  token: string,
): Promise<LaudoConsultado | "inexistente" | typeof NAO_AUTENTICADO | null> {
  try {
    const resposta = await fetch(`${process.env.API_URL}/laudos/${numero}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resposta.status === 401) return NAO_AUTENTICADO;
    if (resposta.status === 404) return "inexistente";
    if (!resposta.ok) {
      console.error(`GET /laudos/${numero} respondeu com status ${resposta.status}`);
      return null;
    }
    const laudo: LaudoConsultado = await resposta.json();
    return laudo;
  } catch {
    // Sem o erro original: os dados do paciente não podem chegar ao log.
    console.error(`Falha ao consultar GET /laudos/${numero}`);
    return null;
  }
}
