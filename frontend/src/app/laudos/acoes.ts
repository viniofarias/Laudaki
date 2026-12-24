"use server";

import { cookies } from "next/headers";
import { COOKIE_TOKEN, lerToken } from "../../acesso/token";
import { NAO_AUTENTICADO } from "../exames/exames";
import { consultarLaudos, type Filtros, type ResultadoConsulta } from "./laudos";

// Server Action: os filtros vão no corpo da requisição, fora do endereço da página.
export async function buscarLaudos(filtros: Filtros, pagina: number): Promise<ResultadoConsulta> {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token || !lerToken(token)) return NAO_AUTENTICADO;
  return consultarLaudos(filtros, pagina, token);
}
