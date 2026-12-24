import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarToken, segundosAPartirDeAgora } from "../../acesso/tokenDeTeste";
import { NAO_AUTENTICADO } from "../exames/exames";
import { buscarLaudos } from "./acoes";
import { SEM_FILTROS, type Filtros } from "./laudos";

const cookie = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.valor ? { value: cookie.valor } : undefined) }),
}));

const FILTROS: Filtros = {
  numero: " 12 ",
  nomePaciente: "Fictício",
  dataNascimento: "1980-02-29",
  dataExame: "2026-01-15",
};

describe("buscarLaudos", () => {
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

  it("envia a página e os filtros no corpo, fora do endereço", async () => {
    const pagina = { laudos: [], total: 0, totalPaginas: 0 };
    fetchSimulado.mockImplementation(async () => new Response(JSON.stringify(pagina)));

    await expect(buscarLaudos(FILTROS, 3)).resolves.toEqual(pagina);
    await buscarLaudos(SEM_FILTROS, 1);

    const chamadas = fetchSimulado.mock.calls.map(([url, opcoes]) => ({
      url,
      metodo: opcoes?.method,
      autorizacao: new Headers(opcoes?.headers).get("Authorization"),
      corpo: JSON.parse(String(opcoes?.body)),
    }));
    const comum = {
      url: "http://api.teste/laudos/busca",
      metodo: "POST",
      autorizacao: `Bearer ${cookie.valor}`,
    };
    const vazio = { numero: null, nomePaciente: "", dataNascimento: null, dataExame: null };
    expect(chamadas).toEqual([
      { ...comum, corpo: { ...FILTROS, numero: 12, pagina: 3 } },
      { ...comum, corpo: { ...vazio, pagina: 1 } },
    ]);
  });

  it("distingue token recusado de falha da API", async () => {
    fetchSimulado.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(buscarLaudos(FILTROS, 1)).resolves.toBe(NAO_AUTENTICADO);
    expect(erroNoLog).not.toHaveBeenCalled();

    fetchSimulado.mockResolvedValueOnce(new Response(null, { status: 400 }));
    await expect(buscarLaudos(FILTROS, 1)).resolves.toBeNull();
  });

  it("não leva os filtros ao log quando a API falha", async () => {
    fetchSimulado.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await buscarLaudos(FILTROS, 1);
    fetchSimulado.mockRejectedValueOnce(new TypeError(`falha ao enviar ${JSON.stringify(FILTROS)}`));
    await expect(buscarLaudos(FILTROS, 1)).resolves.toBeNull();

    expect(erroNoLog).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(erroNoLog.mock.calls)).not.toMatch(/Fictício|1980|2026/);
  });

  it.each([
    ["ausente", undefined],
    ["expirado", criarToken({ name: "Médica", exp: segundosAPartirDeAgora(-1) })],
  ])("com token %s, não chama a API", async (_caso, token) => {
    cookie.valor = token;
    await expect(buscarLaudos(FILTROS, 1)).resolves.toBe(NAO_AUTENTICADO);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });
});
