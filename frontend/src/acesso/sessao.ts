import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_TOKEN, lerToken } from "./token";

export async function exigirSessao(): Promise<{ token: string; nome: string }> {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  // A validade depende do relógio: sem isto, o Next acusa erro ao pré-carregar as páginas.
  await io();
  const dados = lerToken(token);
  if (!token || !dados) redirect("/login");
  return { token, nome: dados.nome };
}
