import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarToken, segundosAPartirDeAgora } from "../../../../acesso/tokenDeTeste";
import { GET } from "./route";

const cookie = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.valor ? { value: cookie.valor } : undefined) }),
}));

describe("GET /laudos/{numero}/pdf", () => {
  const fetchSimulado = vi.fn<typeof fetch>();
  const erroNoLog = vi.fn();
  const abrir = (numero = "12") =>
    GET(new Request("http://teste"), { params: Promise.resolve({ numero }) });

  beforeEach(() => {
    cookie.valor = criarToken({ name: "Médica", exp: segundosAPartirDeAgora(60) });
    vi.stubEnv("API_URL", "http://api.teste");
    vi.stubGlobal("fetch", fetchSimulado);
    vi.spyOn(console, "error").mockImplementation(erroNoLog);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchSimulado.mockReset();
    erroNoLog.mockReset();
  });

  it("repassa o PDF da API com o token do cookie, para abrir na aba e sem guardar cópia", async () => {
    fetchSimulado.mockResolvedValue(new Response("%PDF-teste"));
    const resposta = await abrir();

    expect(await resposta.text()).toBe("%PDF-teste");
    expect(resposta.headers.get("Content-Type")).toBe("application/pdf");
    expect(resposta.headers.get("Content-Disposition")).toBe('inline; filename="laudo-12.pdf"');
    expect(resposta.headers.get("Cache-Control")).toBe("private, no-store");
    const [url, opcoes] = fetchSimulado.mock.calls[0];
    expect(url).toBe("http://api.teste/laudos/12/pdf");
    expect(new Headers(opcoes?.headers).get("Authorization")).toBe(`Bearer ${cookie.valor}`);
  });

  it.each([
    [404, 404, "Laudo não encontrado."],
    [409, 409, "Este laudo ainda não foi exportado."],
    [500, 502, "Não foi possível abrir o PDF. Tente novamente em instantes."],
  ])("traduz o status %i da API", async (status, esperado, mensagem) => {
    fetchSimulado.mockResolvedValue(new Response(null, { status }));
    const resposta = await abrir();
    expect(resposta.status).toBe(esperado);
    expect(await resposta.text()).toBe(mensagem);
  });

  it("não leva o erro original ao log quando a API não responde", async () => {
    fetchSimulado.mockRejectedValue(new TypeError("Paciente Fictício"));
    expect((await abrir()).status).toBe(502);
    expect(JSON.stringify(erroNoLog.mock.calls)).not.toContain("Fictício");
  });

  it("leva ao login sem sessão e quando a API recusa o token", async () => {
    fetchSimulado.mockResolvedValue(new Response(null, { status: 401 }));
    expect((await abrir()).headers.get("Location")).toBe("/login");
    fetchSimulado.mockReset();
    cookie.valor = undefined;
    expect((await abrir()).headers.get("Location")).toBe("/login");
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it.each(["0", "abc", "1/../../exames"])("não chama a API com número inválido: %s", async (numero) => {
    expect((await abrir(numero)).status).toBe(404);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });
});
