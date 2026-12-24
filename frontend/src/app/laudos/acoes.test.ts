import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarToken, segundosAPartirDeAgora } from "../../acesso/tokenDeTeste";
import { NAO_AUTENTICADO } from "../exames/exames";
import { excluirLaudo } from "./acoes";

const cookie = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.valor ? { value: cookie.valor } : undefined) }),
}));

describe("excluirLaudo", () => {
  const fetchSimulado = vi.fn<typeof fetch>();
  const erroNoLog = vi.fn();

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

  it("exclui com só o número no endereço", async () => {
    fetchSimulado.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(excluirLaudo(12)).resolves.toBe("excluido");

    const [url, opcoes] = fetchSimulado.mock.calls[0];
    expect(url).toBe("http://api.teste/laudos/12");
    expect(opcoes?.method).toBe("DELETE");
    expect(new Headers(opcoes?.headers).get("Authorization")).toBe(`Bearer ${cookie.valor}`);
  });

  it.each([
    [401, NAO_AUTENTICADO],
    [404, "inexistente"],
    [500, null],
  ])("traduz o status %i da API", async (status, esperado) => {
    fetchSimulado.mockResolvedValueOnce(new Response(null, { status }));
    await expect(excluirLaudo(12)).resolves.toBe(esperado);
  });

  it("não leva o erro original ao log quando a API não responde", async () => {
    fetchSimulado.mockRejectedValueOnce(new TypeError("Paciente Fictício"));
    await expect(excluirLaudo(12)).resolves.toBeNull();
    expect(erroNoLog.mock.calls).toEqual([["Falha ao consultar DELETE /laudos/12"]]);
  });

  it("sem sessão ou com número fora do formato, não chama a API", async () => {
    // O navegador pode enviar qualquer valor à Server Action, apesar do tipo.
    for (const numero of [0, -1, 1.5, "1/../../exames"]) {
      await expect(excluirLaudo(numero as number)).resolves.toBe("inexistente");
    }
    cookie.valor = undefined;
    await expect(excluirLaudo(12)).resolves.toBe(NAO_AUTENTICADO);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });
});
