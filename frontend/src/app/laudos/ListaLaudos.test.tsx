// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Activity } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NAO_AUTENTICADO } from "../exames/exames";
import { SEM_FILTROS, type Filtros, type PaginaLaudos, type ResultadoConsulta } from "./laudos";
import { ListaLaudos } from "./ListaLaudos";

const buscarLaudos = vi.hoisted(() =>
  vi.fn<(filtros: Filtros, pagina: number) => Promise<ResultadoConsulta>>(),
);
vi.mock("./acoes", () => ({ buscarLaudos }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

function pagina(nome: string, total = 1): PaginaLaudos {
  return {
    laudos: [
      {
        numero: 7,
        nomePaciente: nome,
        dataNascimento: "1980-02-29",
        dataExame: "2026-01-15",
        tipoExame: "Abdome Total",
        atualizadoEm: "2026-01-16T01:30:00Z",
        exportado: false,
      },
    ],
    total,
    totalPaginas: Math.ceil(total / 20),
  };
}
const VAZIA: PaginaLaudos = { laudos: [], total: 0, totalPaginas: 0 };

const preencher = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const botao = (nome: string) => screen.getByRole<HTMLButtonElement>("button", { name: nome });
// O `act` espera a resposta da busca simulada chegar à tela.
const clicar = (nome: string) => act(async () => void fireEvent.click(botao(nome)));
const situacao = () => screen.getByRole("status").textContent;

beforeEach(() => vi.stubEnv("TZ", "America/Sao_Paulo"));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  buscarLaudos.mockReset();
  router.refresh.mockReset();
});

describe("ListaLaudos", () => {
  it("mostra cada laudo, com a última alteração no fuso do navegador", () => {
    render(<ListaLaudos inicial={pagina("Paciente Fictício")} />);
    const celulas = screen.getAllByRole("cell").map((celula) => celula.textContent);
    expect(celulas).toEqual([
      "7",
      "Paciente Fictício",
      "29/02/1980",
      "15/01/2026",
      "Abdome Total",
      "15/01/2026 às 22:30",
      "Editar",
    ]);
  });

  it("cada laudo tem um botão de editar, com só o número no endereço", () => {
    render(<ListaLaudos inicial={pagina("Paciente Fictício")} />);
    const link = screen.getByRole("link", { name: "Editar laudo 7" });
    expect(link.getAttribute("href")).toBe("/laudos/7");
  });

  it("laudo exportado aparece como tal e abre o PDF em nova aba, sem edição", () => {
    const { laudos, ...resto } = pagina("Paciente Fictício");
    render(<ListaLaudos inicial={{ ...resto, laudos: [{ ...laudos[0], exportado: true }] }} />);

    expect(screen.getByText("Exportado")).toBeTruthy();
    const link = screen.getByRole("link", { name: "Visualizar o PDF do laudo 7 em nova aba" });
    expect(link.textContent).toBe("Visualizar");
    expect(link.getAttribute("href")).toBe("/laudos/7/pdf");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.queryByText("Editar")).toBeNull();
  });

  it("não calcula a última alteração no servidor, que pode estar em outro fuso", () => {
    const html = renderToString(<ListaLaudos inicial={pagina("Paciente Fictício")} />);
    expect(html).toContain("Paciente Fictício");
    expect(html).not.toContain(" às ");
  });

  it("busca com todos os filtros a partir da página 1 e limpa em seguida", async () => {
    render(<ListaLaudos inicial={pagina("Inicial", 45)} />);
    buscarLaudos.mockResolvedValue(pagina("Encontrado", 21));
    await clicar("Próxima");

    preencher("Número", "7");
    preencher("Nome do paciente", "encon");
    preencher("Data de nascimento", "1980-02-29");
    preencher("Data do exame", "2026-01-15");
    expect(buscarLaudos).toHaveBeenCalledTimes(1);
    await clicar("Buscar");

    const filtros = {
      numero: "7",
      nomePaciente: "encon",
      dataNascimento: "1980-02-29",
      dataExame: "2026-01-15",
    };
    expect(buscarLaudos).toHaveBeenLastCalledWith(filtros, 1);
    expect(screen.getByText("Encontrado")).toBeTruthy();
    expect(screen.getByText("Página 1 de 2")).toBeTruthy();

    await clicar("Limpar");
    expect(buscarLaudos).toHaveBeenLastCalledWith(SEM_FILTROS, 1);
    expect(screen.getByLabelText<HTMLInputElement>("Nome do paciente").value).toBe("");
  });

  it("pagina com os filtros aplicados, e não com os que estão sendo digitados", async () => {
    render(<ListaLaudos inicial={pagina("Inicial", 45)} />);
    buscarLaudos.mockResolvedValue(pagina("Encontrado", 45));
    preencher("Nome do paciente", "aplicado");
    await clicar("Buscar");
    expect(botao("Anterior").disabled).toBe(true);

    preencher("Nome do paciente", "digitando");
    await clicar("Próxima");
    await clicar("Próxima");

    const aplicados = { ...SEM_FILTROS, nomePaciente: "aplicado" };
    expect(buscarLaudos.mock.calls).toEqual([
      [aplicados, 1],
      [aplicados, 2],
      [aplicados, 3],
    ]);
    expect(screen.getByText("Página 3 de 3")).toBeTruthy();
    expect(botao("Próxima").disabled).toBe(true);

    await clicar("Anterior");
    expect(buscarLaudos).toHaveBeenLastCalledWith(aplicados, 2);
  });

  it.each(["abc", "0", "1.5"])("não busca com número inválido: %s", async (numero) => {
    render(<ListaLaudos inicial={VAZIA} />);
    preencher("Número", numero);
    await clicar("Buscar");
    expect(buscarLaudos).not.toHaveBeenCalled();
  });

  it("avisa que está carregando e bloqueia novas buscas", async () => {
    let responder: (resultado: ResultadoConsulta) => void = () => {};
    buscarLaudos.mockReturnValue(new Promise((resolver) => (responder = resolver)));
    render(<ListaLaudos inicial={pagina("Inicial", 45)} />);
    await clicar("Próxima");

    expect(situacao()).toBe("Carregando laudos...");
    for (const nome of ["Buscar", "Limpar", "Anterior", "Próxima"]) {
      expect(botao(nome).disabled).toBe(true);
    }

    await act(async () => responder(pagina("Segunda", 45)));
    expect(situacao()).toBe("45 laudos");
    expect(screen.getByText("Segunda")).toBeTruthy();
  });

  it("distingue a lista vazia da busca sem resultado", async () => {
    render(<ListaLaudos inicial={VAZIA} />);
    expect(situacao()).toBe("Você ainda não tem laudos salvos.");
    expect(screen.queryByRole("table")).toBeNull();

    buscarLaudos.mockResolvedValue(VAZIA);
    preencher("Nome do paciente", "ninguém");
    await clicar("Buscar");
    expect(situacao()).toBe("Nenhum laudo encontrado para a busca.");
  });

  it("mostra o erro da carga inicial e o da busca, e permite tentar de novo", async () => {
    render(<ListaLaudos inicial={null} />);
    expect(screen.getByRole("alert").textContent).toContain("Não foi possível carregar os laudos.");

    buscarLaudos.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await clicar("Buscar");
    expect(screen.getByRole("alert")).toBeTruthy();

    buscarLaudos.mockResolvedValueOnce(pagina("Recuperado"));
    await clicar("Buscar");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Recuperado")).toBeTruthy();
  });

  it("com a sessão expirada, recarrega a página, que leva ao login", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    render(<ListaLaudos inicial={pagina("Inicial")} />);
    buscarLaudos.mockResolvedValue(NAO_AUTENTICADO);
    await clicar("Buscar");
    expect(reload).toHaveBeenCalledOnce();
  });

  it("ao voltar à tela, descarta a busca anterior e atualiza os dados", async () => {
    const tela = (mode: "visible" | "hidden", inicial: PaginaLaudos) => (
      <Activity mode={mode}>
        <ListaLaudos inicial={inicial} />
      </Activity>
    );
    const { rerender } = render(tela("visible", pagina("Antigo")));
    buscarLaudos.mockResolvedValue(pagina("Buscado"));
    preencher("Nome do paciente", "buscado");
    await clicar("Buscar");

    expect(router.refresh).not.toHaveBeenCalled();
    rerender(tela("hidden", pagina("Antigo")));
    rerender(tela("visible", pagina("Recém-salvo")));
    expect(router.refresh).toHaveBeenCalledOnce();

    expect(screen.queryByText("Buscado")).toBeNull();
    expect(screen.getByText("Recém-salvo")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Nome do paciente").value).toBe("");
  });
});
