import { cookies } from "next/headers";
import { COOKIE_TOKEN, lerToken } from "../../../../acesso/token";
import { FORMATO_NUMERO } from "../../laudos";

const mensagem = (texto: string, status: number) =>
  new Response(texto, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

// Caminho relativo: atrás do Docker, o endereço visto pelo servidor pode não ser o do navegador.
const irParaLogin = () => new Response(null, { status: 303, headers: { Location: "/login" } });

// Repassa o PDF da API: o token fica no cookie HttpOnly, que só o servidor do Next lê.
export async function GET(_requisicao: Request, { params }: RouteContext<"/laudos/[numero]/pdf">) {
  const { numero } = await params;
  if (!FORMATO_NUMERO.test(numero)) return mensagem("Laudo não encontrado.", 404);

  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token || !lerToken(token)) return irParaLogin();

  try {
    const resposta = await fetch(`${process.env.API_URL}/laudos/${numero}/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resposta.status === 401) return irParaLogin();
    if (resposta.status === 404) return mensagem("Laudo não encontrado.", 404);
    if (resposta.status === 409) return mensagem("Este laudo ainda não foi exportado.", 409);
    if (resposta.ok) {
      return new Response(await resposta.arrayBuffer(), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="laudo-${numero}.pdf"`,
          // Dados de saúde: nada fica guardado no navegador nem em intermediários.
          "Cache-Control": "private, no-store",
        },
      });
    }
    console.error(`GET /laudos/${numero}/pdf respondeu com status ${resposta.status}`);
  } catch {
    // Sem o erro original: os dados do paciente não podem chegar ao log.
    console.error(`Falha ao consultar GET /laudos/${numero}/pdf`);
  }
  return mensagem("Não foi possível abrir o PDF. Tente novamente em instantes.", 502);
}
