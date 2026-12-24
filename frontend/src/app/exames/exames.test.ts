import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buscarTemplate,
  dividirEstruturas,
  filtrarExames,
  listarExames,
  NAO_AUTENTICADO,
  type Exame,
} from "./exames";

function exame(identificador: string, nome: string): Exame {
  return { identificador, nome, descricao: "", estruturas: [] };
}

const EXAMES = [
  exame("abdome_total", "Ultrassonografia de Abdome Total"),
  exame("pelvica", "Ultrassonografia Pélvica"),
  exame("abdome_superior", "Ultrassonografia de Abdome Superior"),
];

describe("filtrarExames", () => {
  it.each(["", "   "])("devolve todos quando a busca é vazia: '%s'", (busca) => {
    expect(filtrarExames(EXAMES, busca)).toEqual(EXAMES);
  });

  it("ignora maiúsculas e minúsculas", () => {
    expect(filtrarExames(EXAMES, "ABDOME TOTAL").map((e) => e.identificador)).toEqual([
      "abdome_total",
    ]);
  });

  it("ignora acentos na busca e no nome", () => {
    expect(filtrarExames(EXAMES, "abdôme total").map((e) => e.identificador)).toEqual([
      "abdome_total",
    ]);
    expect(filtrarExames(EXAMES, "pelvica").map((e) => e.identificador)).toEqual(["pelvica"]);
  });

  it("preserva a ordem original dos exames", () => {
    expect(filtrarExames(EXAMES, "abdome").map((e) => e.identificador)).toEqual([
      "abdome_total",
      "abdome_superior",
    ]);
  });

  it("devolve lista vazia quando nada corresponde", () => {
    expect(filtrarExames(EXAMES, "mama")).toEqual([]);
  });
});

describe("dividirEstruturas", () => {
  const estruturas = (quantidade: number) =>
    Array.from({ length: quantidade }, (_, i) => ({ identificador: `e${i}`, nome: `E${i}` }));
  const ids = (lista: { identificador: string }[]) => lista.map((e) => e.identificador);

  it("mostra todas quando há menos que o limite", () => {
    const { visiveis, ocultas } = dividirEstruturas(estruturas(3), 5);
    expect(ids(visiveis)).toEqual(["e0", "e1", "e2"]);
    expect(ocultas).toEqual([]);
  });

  it("não oculta nenhuma quando há exatamente o limite", () => {
    const { visiveis, ocultas } = dividirEstruturas(estruturas(5), 5);
    expect(visiveis).toHaveLength(5);
    expect(ocultas).toEqual([]);
  });

  it("separa as excedentes preservando a ordem", () => {
    const { visiveis, ocultas } = dividirEstruturas(estruturas(8), 5);
    expect(ids(visiveis)).toEqual(["e0", "e1", "e2", "e3", "e4"]);
    expect(ids(ocultas)).toEqual(["e5", "e6", "e7"]);
  });
});

describe("consultas à API", () => {
  const fetchSimulado = vi.fn<typeof fetch>();
  const erroNoLog = vi.fn();
  const TOKEN = "token-de-teste";
  const AUTORIZACAO = { headers: { Authorization: `Bearer ${TOKEN}` } };

  beforeEach(() => {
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

  it("devolve os exames da API consultando GET /exames no endereço configurado", async () => {
    const exames = [exame("abdome_total", "Ultrassonografia de Abdome Total")];
    fetchSimulado.mockResolvedValue(new Response(JSON.stringify(exames), { status: 200 }));

    await expect(listarExames(TOKEN)).resolves.toEqual(exames);
    expect(fetchSimulado).toHaveBeenCalledWith("http://api.teste/exames", AUTORIZACAO);
    expect(erroNoLog).not.toHaveBeenCalled();
  });

  it("devolve null e registra no log quando a API responde com erro HTTP", async () => {
    fetchSimulado.mockResolvedValue(new Response(null, { status: 500 }));

    await expect(listarExames(TOKEN)).resolves.toBeNull();
    expect(erroNoLog).toHaveBeenCalled();
  });

  it("devolve null e registra no log quando a requisição falha na rede", async () => {
    fetchSimulado.mockRejectedValue(new TypeError("fetch failed"));

    await expect(listarExames(TOKEN)).resolves.toBeNull();
    expect(erroNoLog).toHaveBeenCalled();
  });

  it("busca o template no caminho do exame", async () => {
    const exame = {
      versao: 2,
      template: {
        identificador: "abdome_total",
        nome: "Abdome Total",
        opiniao_padrao: "Normal.",
        estruturas_anatomicas: [],
      },
    };
    fetchSimulado.mockResolvedValue(new Response(JSON.stringify(exame), { status: 200 }));

    await expect(buscarTemplate("abdome_total", TOKEN)).resolves.toEqual(exame);
    expect(fetchSimulado).toHaveBeenCalledExactlyOnceWith(
      "http://api.teste/exames/abdome_total",
      AUTORIZACAO,
    );
  });

  it("distingue token recusado de falha da API", async () => {
    fetchSimulado.mockImplementation(async () => new Response(null, { status: 401 }));

    await expect(listarExames(TOKEN)).resolves.toBe(NAO_AUTENTICADO);
    await expect(buscarTemplate("pelvica", TOKEN)).resolves.toBe(NAO_AUTENTICADO);
    expect(erroNoLog).not.toHaveBeenCalled();
  });

  it("distingue exame inexistente de falha da API", async () => {
    fetchSimulado.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(buscarTemplate("pelvica", TOKEN)).resolves.toBe("inexistente");
    expect(erroNoLog).not.toHaveBeenCalled();

    fetchSimulado.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(buscarTemplate("pelvica", TOKEN)).resolves.toBeNull();

    fetchSimulado.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(buscarTemplate("pelvica", TOKEN)).resolves.toBeNull();
    expect(erroNoLog).toHaveBeenCalledTimes(2);
  });

  it.each(["", ".", "..", "a/b", "..%2Fhealth", "a?x=1", "a#b", "a\\b"])(
    "não chama a API com identificador fora do formato: '%s'",
    async (identificador) => {
      await expect(buscarTemplate(identificador, TOKEN)).resolves.toBe("inexistente");
      expect(fetchSimulado).not.toHaveBeenCalled();
    },
  );
});
