import { cookies } from "next/headers";
import { COOKIE_TOKEN } from "../../acesso/token";

export async function POST() {
  (await cookies()).delete(COOKIE_TOKEN);
  // Caminho relativo: atrás do Docker, o endereço visto pelo servidor pode não ser o do navegador.
  return new Response(null, { status: 303, headers: { Location: "/login" } });
}
