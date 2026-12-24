// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Op } from "quill";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { carregarTemplateReal } from "../../../motor/dadosDeTeste";
import { simularDialogo } from "../../dialogoDeTeste";
import { AreaDeTrabalho } from "./AreaDeTrabalho";
import type { DadosLaudo, LaudoAberto, ResultadoSalvamento } from "./salvamento";

const acoes = vi.hoisted(() => ({
  salvarLaudo:
    vi.fn<(numero: number | null, dados: DadosLaudo) => Promise<ResultadoSalvamento>>(),
  exportarLaudo: vi.fn<(numero: number, dados: DadosLaudo) => Promise<ResultadoSalvamento>>(),
}));
vi.mock("./acoes", () => acoes);
const { salvarLaudo, exportarLaudo } = acoes;

const template = carregarTemplateReal();
const SEM_PENDENCIAS: Op[] = [
  { insert: "Texto fictício." },
  { insert: "\n", attributes: { trecho: "analise:figado" } },
];
const COM_PENDENCIAS: Op[] = [
  { insert: "Medindo {dimen" },
  { insert: "sao}", attributes: { bold: true } },
  { insert: " no segmento {segmento}, com {dimensao}." },
  { insert: "\n", attributes: { trecho: "analise:figado" } },
  { insert: "Linha avulsa com {outra}.\n" },
];

const aberto = (ops: Op[]): LaudoAberto => ({
  numero: 12,
  tipoExame: template.identificador,
  // Desatualizado: também pode ser exportado.
  versaoTemplate: 1,
  nomePaciente: "Paciente Fictício",
  dataNascimento: "1980-02-29",
  dataExame: "2026-01-15",
  preenchimento: {},
  conteudo: { ops },
  atualizadoEm: "2026-01-16T01:30:00Z",
});

async function abrir(ops?: Op[]) {
  render(
    <AreaDeTrabalho
      template={template}
      versaoTemplate={2}
      usuario={null}
      aberto={ops && aberto(ops)}
    />,
  );
  await screen.findByRole("textbox", { name: "Texto do laudo" });
}

const clicar = (nome: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name: nome })));
const modal = (nome: string) => screen.getByRole("dialog", { name: nome });
const baixarPdf = vi.fn<typeof fetch>();
const baixados: string[] = [];

beforeAll(simularDialogo);
beforeEach(() => {
  baixarPdf.mockResolvedValue(
    new Response("%PDF-teste", { headers: { "Content-Type": "application/pdf" } }),
  );
  vi.stubGlobal("fetch", baixarPdf);
  // O jsdom não implementa URLs de blob nem o download.
  URL.createObjectURL = () => "blob:teste";
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    baixados.push(this.download);
  });
  exportarLaudo.mockResolvedValue({ numero: 12 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  salvarLaudo.mockReset();
  exportarLaudo.mockReset();
  baixarPdf.mockReset();
  baixados.length = 0;
});

describe("Salvar e Exportar PDF", () => {
  it("só exporta depois da confirmação, que avisa que é definitivo", async () => {
    await abrir(SEM_PENDENCIAS);
    await clicar("Salvar e Exportar PDF");
    expect(modal("Exportar o laudo nº 12?").textContent).toContain("não poderá mais ser editado");
    await clicar("Cancelar");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(exportarLaudo).not.toHaveBeenCalled();

    await clicar("Salvar e Exportar PDF");
    await clicar("Exportar");
    expect(salvarLaudo).not.toHaveBeenCalled();
    expect(exportarLaudo).toHaveBeenCalledOnce();
    const [numero, dados] = exportarLaudo.mock.calls[0];
    expect(numero).toBe(12);
    expect(dados.versaoTemplate).toBe(1);
    expect(JSON.stringify(dados.conteudo)).toContain("Texto fictício.");

    expect(baixarPdf).toHaveBeenCalledWith("/laudos/12/pdf");
    expect(baixados).toEqual(["laudo-12.pdf"]);
    const sucesso = within(modal("Laudo exportado"));
    expect(sucesso.getByRole("link").getAttribute("href")).toBe("/laudos");
    expect(sucesso.queryByRole("button")).toBeNull();
  });

  it("depois de exportar, o Esc não devolve ao editor", async () => {
    await abrir(SEM_PENDENCIAS);
    await clicar("Salvar e Exportar PDF");
    await clicar("Exportar");
    act(() => modal("Laudo exportado").dispatchEvent(new Event("cancel", { cancelable: true })));
    act(() => (modal("Laudo exportado") as HTMLDialogElement).close());
    expect(modal("Laudo exportado")).toBeTruthy();
  });

  it("lista as marcações pendentes por estrutura e não exporta", async () => {
    await abrir(COM_PENDENCIAS);
    await clicar("Salvar e Exportar PDF");
    const itens = within(modal("Há marcações não preenchidas")).getAllByRole("listitem");
    expect(itens.map((item) => item.textContent)).toEqual([
      "Fígado: {dimensao}, {segmento}",
      "Outros trechos: {outra}",
    ]);
    await clicar("Fechar");
    expect(exportarLaudo).not.toHaveBeenCalled();
    expect(salvarLaudo).not.toHaveBeenCalled();
  });

  it("exige as Informações antes de pedir a confirmação", async () => {
    await abrir();
    await clicar("Salvar e Exportar PDF");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Informe o nome do paciente.")).toBeTruthy();
  });

  it("laudo novo é salvo antes; se a exportação falhar, tentar de novo não cria outro", async () => {
    await abrir();
    await clicar("Informações");
    const preencher = (rotulo: string, value: string) =>
      fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    preencher("Nome do paciente", "Paciente Fictício");
    preencher("Data de nascimento", "1980-02-29");
    salvarLaudo.mockResolvedValue({ numero: 30 });
    exportarLaudo.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await clicar("Salvar e Exportar PDF");
    expect(modal("Salvar e exportar este laudo?")).toBeTruthy();
    await clicar("Exportar");
    expect(modal("Laudo não exportado").textContent).toContain("foi salvo e continua editável");
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("Laudo nº 30");
    await clicar("Fechar");

    await clicar("Salvar e Exportar PDF");
    await clicar("Exportar");
    expect(modal("Laudo exportado")).toBeTruthy();
    expect(salvarLaudo).toHaveBeenCalledOnce();
    expect(salvarLaudo.mock.calls[0][0]).toBeNull();
    expect(exportarLaudo.mock.calls.map(([numero]) => numero)).toEqual([30, 30]);
  });

  it.each([
    ["exportado", "Laudo já exportado"],
    ["recusado", "Laudo não exportado"],
  ] as const)("mostra o erro '%s' e não baixa o PDF", async (erro, titulo) => {
    exportarLaudo.mockResolvedValue({ erro });
    await abrir(SEM_PENDENCIAS);
    await clicar("Salvar e Exportar PDF");
    await clicar("Exportar");
    expect(modal(titulo)).toBeTruthy();
    expect(baixarPdf).not.toHaveBeenCalled();
  });

  it.each([
    ["erro da API", () => new Response(null, { status: 502 })],
    ["página de login", () => new Response("", { headers: { "Content-Type": "text/html" } })],
  ])("avisa quando só o download falha: %s", async (_caso, resposta) => {
    baixarPdf.mockResolvedValue(resposta());
    await abrir(SEM_PENDENCIAS);
    await clicar("Salvar e Exportar PDF");
    await clicar("Exportar");
    expect(modal("Laudo exportado").textContent).toContain("não pôde ser baixado");
    expect(baixados).toEqual([]);
  });
});
