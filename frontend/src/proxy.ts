import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_TOKEN, lerToken } from "./acesso/token";

export function proxy(requisicao: NextRequest) {
  if (lerToken(requisicao.cookies.get(COOKIE_TOKEN)?.value)) return NextResponse.next();
  // Server Action (sempre POST): redirecionar tiraria do ar a tela com o laudo ainda não salvo.
  // A própria ação confere a sessão e devolve o erro.
  if (requisicao.method === "POST" && requisicao.headers.has("next-action")) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL("/login", requisicao.url));
}

export const config = {
  matcher: ["/exames/:path*", "/laudos/:path*"],
};
