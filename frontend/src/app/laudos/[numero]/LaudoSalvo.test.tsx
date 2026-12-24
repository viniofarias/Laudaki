// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Op } from "quill";
import { Activity } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { carregarTemplateReal } from "../../../motor/dadosDeTeste";
import { simularDialogo } from "../../dialogoDeTeste";
import { montarConteudo } from "../../exames/[identificador]/conteudo";
import {
  restaurarLaudo,
  type DadosLaudo,
  type LaudoAberto,
  type Preenchimento,
  type ResultadoSalvamento,
} from "../../exames/[identificador]/salvamento";
import { NAO_AUTENTICADO } from "../../exames/exames";
import type { ResultadoAbertura } from "./acoes";
import { LaudoSalvo } from "./LaudoSalvo";

const abrirLaudo = vi.hoisted(() => vi.fn<(numero: number) => Promise<ResultadoAbertura>>());
vi.mock("./acoes", () => ({ abrirLaudo }));
const salvarLaudo = vi.hoisted(() =>
  vi.fn<(numero: number | null, dados: DadosLaudo) => Promise<ResultadoSalvamento>>(),
);
vi.mock("../../exames/[identificador]/acoes", () => ({ salvarLaudo }));

const template = carregarTemplateReal();
const VERSAO = 3;
const EXPLICACAO =
  "O formulário não pode ser restaurado neste laudo, pois a versão do template em que foi construído está desatualizada. O texto e as “Informações” continuam editáveis.";

const PREENCHIMENTO: Preenchimento = {
  figado: {
    parenquima_hepatico: {
      opcoes: {
        identificador: "esteatose",
        campos_filhos: [
          { identificador: "dimensoes_aumentadas_esteatose", opcoes: { identificador: "true" } },
          { identificador: "graduacao_esteatose", opcoes: { identificador: "grau_ii" } },
        ],
      },
      placeholders: [],
    },
    hemangiomas: { placeholders: [{ dimensao: "6,0", segmento: "VI" }, { dimensao: "3,0" }] },
  },
  vias_biliares: {
    condicoes: {
      opcoes: { identificador: "dilatado" },
      placeholders: [{ tipo: ["intra-hepáticas"] }],
    },
  },
};

// Conteúdo gerado pelo formulário, com edições manuais em dois trechos e uma linha avulsa.
function conteudoEditado(): Op[] {
  const laudo = restaurarLaudo(template, VERSAO, {
    versaoTemplate: VERSAO,
    preenchimento: PREENCHIMENTO,
  });
  if (!laudo) throw new Error("preenchimento de teste inválido");
  const ops = montarConteudo(laudo);
  const antesDe = (trecho: string) => ops.findIndex((op) => op.attributes?.trecho === trecho);
  ops.splice(antesDe("analise:pancreas"), 0, {
    insert: " Edição no pâncreas.",
    attributes: { bold: true },
  });
  ops.splice(antesDe("analise:figado"), 0, { insert: " Edição no fígado." });
  ops.push({ insert: "Linha avulsa." }, { insert: "\n", attributes: { align: "right" } });
  return ops;
}

function laudoAberto(dados: Partial<LaudoAberto> = {}): LaudoAberto {
  return {
    numero: 12,
    tipoExame: template.identificador,
    versaoTemplate: VERSAO,
    nomePaciente: "Paciente Fictício",
    dataNascimento: "1980-02-29",
    dataExame: "2026-01-15",
    preenchimento: PREENCHIMENTO,
    conteudo: { ops: conteudoEditado() },
    atualizadoEm: "2026-01-16T01:30:00Z",
    ...dados,
  };
}

const responder = (dados?: Partial<LaudoAberto>) =>
  abrirLaudo.mockResolvedValue({
    laudo: laudoAberto(dados),
    exame: { versao: VERSAO, template },
  });

const tela = () => (
  <LaudoSalvo numero={12} cabecalho={<p>Cabeçalho simples</p>} usuario={<p>Usuário</p>} />
);
const editor = () => screen.findByRole("textbox", { name: "Texto do laudo" });
const linhas = (texto: HTMLElement) =>
  [...texto.children].map((l) => [l.getAttribute("data-trecho"), l.textContent] as const);
const botao = (nome: string) => screen.getByRole<HTMLButtonElement>("button", { name: nome });
const clicar = (nome: string) => act(async () => void fireEvent.click(botao(nome)));
const campo = (rotulo: string) => screen.getByLabelText<HTMLInputElement>(rotulo);

async function salvar(): Promise<DadosLaudo> {
  salvarLaudo.mockResolvedValue({ numero: 12 });
  await clicar("Salvar");
  expect(screen.getByRole("dialog", { name: "Atualizar o laudo nº 12?" })).toBeTruthy();
  await clicar("Atualizar");
  expect(screen.getByRole("dialog", { name: "Laudo salvo" })).toBeTruthy();
  expect(salvarLaudo).toHaveBeenCalledOnce();
  const [numero, dados] = salvarLaudo.mock.calls[0];
  expect(numero).toBe(12);
  return dados;
}

function esperarSoOCarregamento() {
  expect(screen.getByRole("status").textContent).toBe("Carregando laudo...");
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("main")).toBeNull();
}

beforeAll(simularDialogo);
beforeEach(() => vi.stubEnv("TZ", "America/Sao_Paulo"));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  abrirLaudo.mockReset();
  salvarLaudo.mockReset();
});

// Primeiro no arquivo: depois dele, o módulo do editor já está carregado.
describe("carregamento", () => {
  it("só mostra o indicador, sem como salvar, até os dados e o editor estarem prontos", async () => {
    let responderDados: (resultado: ResultadoAbertura) => void = () => {};
    abrirLaudo.mockReturnValue(new Promise((resolver) => (responderDados = resolver)));
    render(tela());
    esperarSoOCarregamento();

    act(() => responderDados({ laudo: laudoAberto(), exame: { versao: VERSAO, template } }));
    await act(async () => {});
    // Os dados chegaram e o editor ainda não: a tela existe, mas oculta e bloqueada.
    esperarSoOCarregamento();
    const oculto = screen.getByText<HTMLButtonElement>("Salvar", { selector: "button" });
    expect(oculto.disabled).toBe(true);
    fireEvent.click(oculto);
    expect(screen.queryByRole("dialog", { hidden: true })).toBeNull();

    await editor();
    expect(screen.queryByText("Carregando laudo...")).toBeNull();
    expect(botao("Salvar").disabled).toBe(false);
  });

  it.each([
    [null, "Não foi possível carregar o laudo. Tente novamente em instantes."],
    ["inexistente", "Laudo não encontrado."],
  ] as const)("troca o indicador pela mensagem: %s", async (resultado, mensagem) => {
    abrirLaudo.mockResolvedValue(resultado);
    render(tela());
    expect((await screen.findByRole("alert")).textContent).toBe(mensagem);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
  });

  it("trata a falta de resposta do servidor como falha", async () => {
    abrirLaudo.mockRejectedValue(new TypeError("Failed to fetch"));
    render(tela());
    expect(await screen.findByRole("alert")).toBeTruthy();
  });

  it("com a sessão expirada, recarrega a página, que leva ao login", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    abrirLaudo.mockResolvedValue(NAO_AUTENTICADO);
    render(tela());
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
  });
});

describe("laudo salvo", () => {
  it("restaura cabeçalho, informações, formulário e texto como foram salvos", async () => {
    responder();
    render(tela());
    const texto = await editor();

    expect(screen.getByRole("status").textContent).toBe(
      "Laudo nº 12 · Salvo em 15/01/2026 às 22:30",
    );
    expect(texto.textContent).toContain("Edição no fígado.");
    expect(texto.textContent).toContain("Linha avulsa.");

    expect(screen.getByRole<HTMLInputElement>("radio", { checked: true }).labels?.[0].textContent)
      .toBe("Esteatose");
    expect(screen.getByRole<HTMLInputElement>("checkbox").checked).toBe(true);
    expect(screen.getAllByRole<HTMLSelectElement>("combobox").map((s) => s.value)).toContain(
      "grau_ii",
    );
    const [item1, item2] = ["Item 1", "Item 2"].map((name) => screen.getByRole("group", { name }));
    const valores = (item: HTMLElement) =>
      [...item.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")].map(
        (c) => c.value,
      );
    expect(valores(item1)).toEqual(["6,0", "VI"]);
    expect(valores(item2)).toEqual(["3,0", ""]);

    await clicar("Vias Biliares");
    expect(campo("intra-hepáticas").checked).toBe(true);
    expect(texto.textContent).toContain("{graduacao}");

    await clicar("Informações");
    expect(campo("Nome do paciente").value).toBe("Paciente Fictício");
    expect(campo("Data de nascimento").value).toBe("1980-02-29");
    expect(campo("Data do exame").value).toBe("2026-01-15");
  });

  it("salvar sem alterar atualiza o registro com os mesmos dados", async () => {
    responder();
    render(tela());
    await editor();
    const { conteudo, ...gravado } = laudoAberto();

    const { conteudo: enviado, ...dados } = await salvar();
    expect(gravado).toEqual({ ...dados, numero: 12, atualizadoEm: gravado.atualizadoEm });
    // O Quill junta operações vizinhas de mesmo formato; o texto e os formatos são os mesmos.
    const porCaractere = (ops: Op[]) =>
      ops.flatMap(({ insert, attributes }) =>
        [...String(insert)].map((c) => [c, attributes ?? {}] as const),
      );
    expect(porCaractere(enviado.ops)).toEqual(porCaractere(conteudo.ops));
  });

  it("reaberto com o que foi enviado, envia exatamente o mesmo", async () => {
    responder();
    render(tela());
    await editor();
    const primeiro = await salvar();
    cleanup();
    salvarLaudo.mockReset();

    responder(JSON.parse(JSON.stringify(primeiro)));
    render(tela());
    await editor();
    expect(await salvar()).toEqual(primeiro);
  });

  it("alterar um campo troca só os parágrafos da estrutura", async () => {
    responder();
    render(tela());
    const texto = await editor();
    const antes = linhas(texto);

    const grau = screen
      .getAllByRole<HTMLSelectElement>("combobox")
      .find((s) => s.value === "grau_ii");
    await act(async () => void fireEvent.change(grau!, { target: { value: "grau_iii" } }));

    const deFora = (todas: typeof antes) => todas.filter(([trecho]) => !trecho?.endsWith(":figado"));
    const depois = linhas(texto);
    expect(depois).not.toEqual(antes);
    expect(deFora(depois)).toEqual(deFora(antes));
    expect(texto.textContent).not.toContain("Edição no fígado.");
    expect(texto.textContent).toContain("Edição no pâncreas.");
  });
});

describe("laudo exportado", () => {
  it("mostra só o aviso e o PDF, sem editor nem formulário", async () => {
    abrirLaudo.mockResolvedValue("exportado");
    render(tela());

    expect((await screen.findByRole("alert")).textContent).toContain("não pode mais ser alterado");
    const link = screen.getByRole("link", { name: "Visualizar PDF" });
    expect(link.getAttribute("href")).toBe("/laudos/12/pdf");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("laudo desatualizado", () => {
  const INAPLICAVEL: Preenchimento = { figado: { campo_removido: { placeholders: [{ dimensao: "1" }] } } };

  it.each([
    ["versão diferente", { versaoTemplate: VERSAO - 1 }],
    ["preenchimento inaplicável", { preenchimento: INAPLICAVEL }],
  ] satisfies [string, Partial<LaudoAberto>][])("%s: bloqueia só o formulário e mantém o que estava gravado", async (_caso, dados) => {
    responder(dados);
    render(tela());
    const texto = await editor();

    for (const estrutura of ["Vias Biliares", "Fígado"]) {
      await clicar(estrutura);
      expect(screen.getByText(EXPLICACAO)).toBeTruthy();
      const painel = screen.getByRole("heading", { name: `Parâmetros: ${estrutura}` });
      expect(within(painel.parentElement!).queryByRole("group")).toBeNull();
    }

    expect(texto.getAttribute("contenteditable")).toBe("true");
    texto.querySelector("[data-trecho='analise:pancreas']")!.prepend("Digitado. ");
    await clicar("Informações");
    expect(screen.queryByText(EXPLICACAO)).toBeNull();
    fireEvent.change(campo("Nome do paciente"), { target: { value: "Outro Nome" } });

    const enviado = await salvar();
    const gravado = laudoAberto(dados);
    expect(enviado.nomePaciente).toBe("Outro Nome");
    expect(enviado.preenchimento).toEqual(gravado.preenchimento);
    expect(enviado.versaoTemplate).toBe(gravado.versaoTemplate);
    expect(JSON.stringify(enviado.conteudo)).toContain("Digitado. ");
    expect(JSON.stringify(enviado.conteudo)).toContain("Edição no fígado.");
  });
});

describe("volta à tela", () => {
  const comModo = (mode: "visible" | "hidden") => <Activity mode={mode}>{tela()}</Activity>;

  it("busca de novo e não mostra nem salva o estado antigo", async () => {
    responder({ nomePaciente: "Nome Antigo" });
    const { rerender } = render(comModo("visible"));
    await editor();
    rerender(comModo("hidden"));

    let responderDados: (resultado: ResultadoAbertura) => void = () => {};
    abrirLaudo.mockReturnValue(new Promise((resolver) => (responderDados = resolver)));
    rerender(comModo("visible"));
    esperarSoOCarregamento();
    expect(abrirLaudo).toHaveBeenCalledTimes(2);

    await act(async () =>
      responderDados({
        laudo: laudoAberto({ nomePaciente: "Nome Recente" }),
        exame: { versao: VERSAO, template },
      }),
    );
    await editor();
    expect((await salvar()).nomePaciente).toBe("Nome Recente");
  });

  it("ignora a resposta atrasada da exibição anterior", async () => {
    let responderAntiga: (resultado: ResultadoAbertura) => void = () => {};
    abrirLaudo.mockReturnValueOnce(new Promise((resolver) => (responderAntiga = resolver)));
    const { rerender } = render(comModo("visible"));
    rerender(comModo("hidden"));
    responder({ nomePaciente: "Nome Recente" });
    rerender(comModo("visible"));
    await editor();

    await act(async () =>
      responderAntiga({
        laudo: laudoAberto({ nomePaciente: "Nome Antigo" }),
        exame: { versao: VERSAO, template },
      }),
    );
    await clicar("Informações");
    expect(campo("Nome do paciente").value).toBe("Nome Recente");
  });
});
