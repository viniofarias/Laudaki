import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_TOKEN, lerToken } from "./acesso/token";

export function proxy(requisicao: NextRequest) {
  if (lerToken(requisicao.cookies.get(COOKIE_TOKEN)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", requisicao.url));
}

export const config = {
  matcher: "/exames/:path*",
};
