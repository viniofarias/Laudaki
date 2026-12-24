import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarToken, segundosAPartirDeAgora } from "../../../acesso/tokenDeTeste";
import { exportarLaudo, salvarLaudo } from "./acoes";
import type { DadosLaudo } from "./salvamento";

const cookie = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.valor ? { value: cookie.valor } : undefined) }),
}));

const DADOS: DadosLaudo = {
  nomePaciente: "Paciente Fictício",
  dataNascimento: "1980-02-29",
  dataExame: "2026-01-15",
  tipoExame: "abdome_total",
  versaoTemplate: 1,
  preenchimento: {},
  conteudo: { ops: [{ insert: "Texto fictício\n" }] },
};

describe("salvarLaudo", () => {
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

  it("cria no primeiro salvamento e depois atualiza o laudo com o número devolvido", async () => {
    responder(201, { numero: 12 });
    responder(200, { numero: 12 });

    const criado = await salvarLaudo(null, DADOS);
    expect(criado).toEqual({ numero: 12 });
    if (!("numero" in criado)) return;
    const editado = { ...DADOS, nomePaciente: "Outro Nome" };
    await expect(salvarLaudo(criado.numero, editado)).resolves.toEqual({ numero: 12 });

    const chamadas = fetchSimulado.mock.calls.map(([url, opcoes]) => ({
      url,
      metodo: opcoes?.method,
      corpo: JSON.parse(String(opcoes?.body)),
      autorizacao: new Headers(opcoes?.headers).get("Authorization"),
    }));
    const autorizacao = `Bearer ${cookie.valor}`;
    expect(chamadas).toEqual([
      { url: "http://api.teste/laudos", metodo: "POST", corpo: DADOS, autorizacao },
      { url: "http://api.teste/laudos/12", metodo: "PUT", corpo: editado, autorizacao },
    ]);
  });

  it.each([
    [400, "recusado"],
    [401, "sessao_expirada"],
    [404, "inexistente"],
    [409, "exportado"],
    [413, "recusado"],
    [500, "falha"],
  ])("traduz o status %i da API em '%s'", async (status, erro) => {
    responder(status);
    await expect(salvarLaudo(12, DADOS)).resolves.toEqual({ erro });
  });

  it("não leva dados do paciente ao log quando a API falha", async () => {
    responder(500);
    await salvarLaudo(null, DADOS);
    fetchSimulado.mockRejectedValueOnce(new TypeError(`falha ao enviar ${JSON.stringify(DADOS)}`));
    await expect(salvarLaudo(null, DADOS)).resolves.toEqual({ erro: "falha" });

    expect(erroNoLog).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(erroNoLog.mock.calls)).not.toContain("fictício");
    expect(JSON.stringify(erroNoLog.mock.calls)).not.toContain("Fictício");
  });

  it.each([
    ["ausente", undefined],
    ["expirado", criarToken({ name: "Médica", exp: segundosAPartirDeAgora(-1) })],
  ])("com token %s, avisa que a sessão expirou sem chamar a API", async (_caso, token) => {
    cookie.valor = token;
    await expect(salvarLaudo(null, DADOS)).resolves.toEqual({ erro: "sessao_expirada" });
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, "1/../../exames"])(
    "não chama a API com número fora do formato: %s",
    async (numero) => {
      // O navegador pode enviar qualquer valor à Server Action, apesar do tipo.
      await expect(salvarLaudo(numero as number, DADOS)).resolves.toEqual({ erro: "inexistente" });
      expect(fetchSimulado).not.toHaveBeenCalled();
    },
  );

  it("exporta com os dados no corpo e só o número no endereço", async () => {
    responder(200, { numero: 12 });
    await expect(exportarLaudo(12, DADOS)).resolves.toEqual({ numero: 12 });
    const [url, opcoes] = fetchSimulado.mock.calls[0];
    expect(url).toBe("http://api.teste/laudos/12/exportacao");
    expect(opcoes?.method).toBe("POST");
    expect(JSON.parse(String(opcoes?.body))).toEqual(DADOS);

    responder(409);
    await expect(exportarLaudo(12, DADOS)).resolves.toEqual({ erro: "exportado" });
    fetchSimulado.mockReset();
    await expect(exportarLaudo("1/.." as unknown as number, DADOS)).resolves.toEqual({
      erro: "inexistente",
    });
    expect(fetchSimulado).not.toHaveBeenCalled();
  });
});
