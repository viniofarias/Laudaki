import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { COOKIE_TOKEN } from "./acesso/token";
import { criarToken, segundosAPartirDeAgora } from "./acesso/tokenDeTeste";
import { config, proxy } from "./proxy";

function acessar(token?: string) {
  const headers = token ? { cookie: `${COOKIE_TOKEN}=${token}` } : undefined;
  return proxy(new NextRequest("http://laudaki.teste/exames/abdome_total", { headers }));
}

describe("proxy", () => {
  it.each([
    ["sem token", undefined],
    ["com token expirado", criarToken({ name: "Médica", exp: segundosAPartirDeAgora(-1) })],
  ])("redireciona para o login %s", (_caso, token) => {
    const resposta = acessar(token);
    expect(resposta.status).toBe(307);
    expect(resposta.headers.get("location")).toBe("http://laudaki.teste/login");
  });

  it("deixa passar com token no prazo", () => {
    const resposta = acessar(criarToken({ name: "Médica", exp: segundosAPartirDeAgora(60) }));
    expect(resposta.headers.get("location")).toBeNull();
  });

  // Sem isto, salvar com a sessão expirada tiraria da tela o laudo em edição.
  it.each([
    ["POST", null],
    ["GET", "http://laudaki.teste/login"],
  ])("sem sessão, Server Action só passa em POST: %s", (method, destino) => {
    const resposta = proxy(
      new NextRequest("http://laudaki.teste/exames/abdome_total", {
        method,
        headers: { "next-action": "id-da-acao" },
      }),
    );
    expect(resposta.headers.get("location")).toBe(destino);
  });

  it.each([
    ["/exames", true],
    ["/exames/abdome_total", true],
    ["/laudos", true],
    ["/laudos/1", true],
    ["/login", false],
    ["/sair", false],
  ])("protege só as telas logadas: %s", (url, protegida) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(protegida);
  });
});
