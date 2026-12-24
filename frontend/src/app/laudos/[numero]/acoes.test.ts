import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarToken, segundosAPartirDeAgora } from "../../../acesso/tokenDeTeste";
import { NAO_AUTENTICADO } from "../../exames/exames";
import { abrirLaudo } from "./acoes";

const cookie = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.valor ? { value: cookie.valor } : undefined) }),
}));

const LAUDO = { numero: 12, tipoExame: "abdome_total", nomePaciente: "Paciente Fictício" };
const EXAME = { versao: 1, template: { identificador: "abdome_total" } };

describe("abrirLaudo", () => {
  const fetchSimulado = vi.fn<typeof fetch>();
  const erroNoLog = vi.fn();
  const responder = (status: number, corpo?: object) =>
    fetchSimulado.mockResolvedValueOnce(
      new Response(corpo ? JSON.stringify(corpo) : null, { status }),
    );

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

  it("consulta o laudo pelo número e o template do exame dele", async () => {
    responder(200, LAUDO);
    responder(200, EXAME);
    await expect(abrirLaudo(12)).resolves.toEqual({ laudo: LAUDO, exame: EXAME });

    const chamadas = fetchSimulado.mock.calls.map(([url, opcoes]) => [
      url,
      new Headers(opcoes?.headers).get("Authorization"),
    ]);
    expect(chamadas).toEqual([
      ["http://api.teste/laudos/12", `Bearer ${cookie.valor}`],
      ["http://api.teste/exames/abdome_total", `Bearer ${cookie.valor}`],
    ]);
  });

  it.each([
    [401, NAO_AUTENTICADO],
    [404, "inexistente"],
    [500, null],
  ])("traduz o status %i da API", async (status, esperado) => {
    responder(status);
    await expect(abrirLaudo(12)).resolves.toBe(esperado);
  });

  it("de um laudo exportado, só avisa, sem levar os dados ao navegador", async () => {
    responder(200, { ...LAUDO, exportado: true });
    await expect(abrirLaudo(12)).resolves.toBe("exportado");
    expect(fetchSimulado).toHaveBeenCalledOnce();
  });

  it.each([404, 500])("falha quando o template não vem: %i", async (status) => {
    responder(200, LAUDO);
    responder(status);
    await expect(abrirLaudo(12)).resolves.toBeNull();
  });

  it("não leva dados do paciente ao log quando a API falha", async () => {
    fetchSimulado.mockRejectedValueOnce(new TypeError(`falha: ${JSON.stringify(LAUDO)}`));
    await expect(abrirLaudo(12)).resolves.toBeNull();
    expect(erroNoLog).toHaveBeenCalledOnce();
    expect(JSON.stringify(erroNoLog.mock.calls)).not.toContain("Fictício");
  });

  it("sem sessão ou com número fora do formato, não chama a API", async () => {
    // O navegador pode enviar qualquer valor à Server Action, apesar do tipo.
    for (const numero of [0, -1, 1.5, "1/../../exames"]) {
      await expect(abrirLaudo(numero as number)).resolves.toBe("inexistente");
    }
    cookie.valor = undefined;
    await expect(abrirLaudo(12)).resolves.toBe(NAO_AUTENTICADO);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });
});
