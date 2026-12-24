// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Activity, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { simularDialogo } from "../dialogoDeTeste";
import { MenuLateral } from "./MenuLateral";

const navegar = vi.hoisted(() => vi.fn<(destino: string) => void>());
vi.mock("next/navigation", () => ({
  usePathname: () => "/laudos",
  useRouter: () => ({ push: navegar }),
}));
// Mesmo contrato do Link do App Router: `onNavigate` pode impedir a navegação.
vi.mock("next/link", () => ({
  default: ({
    href,
    onNavigate,
    children,
    ...resto
  }: {
    href: string;
    onNavigate: (evento: { preventDefault: () => void }) => void;
    children: ReactNode;
  }) => (
    <a
      {...resto}
      href={href}
      onClick={(e) => {
        e.preventDefault();
        let impedida = false;
        onNavigate({ preventDefault: () => (impedida = true) });
        if (!impedida) navegar(href);
      }}
    >
      {children}
    </a>
  ),
}));

const enviado = vi.fn<(acao: string, metodo: string) => void>();
function registrarEnvio(evento: Event) {
  evento.preventDefault();
  const formulario = evento.target as HTMLFormElement;
  enviado(new URL(formulario.action).pathname, formulario.method);
}

const abrir = () => fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
const barra = () => screen.queryByRole<HTMLDialogElement>("dialog", { name: "Menu" });
const confirmacao = () =>
  screen.queryByRole<HTMLDialogElement>("dialog", { name: "Sair desta tela?" });
const clicar = (papel: "link" | "button", nome: string) =>
  fireEvent.click(screen.getByRole(papel, { name: nome }));

beforeAll(simularDialogo);
beforeEach(() => document.addEventListener("submit", registrarEnvio));
afterEach(() => {
  cleanup();
  document.removeEventListener("submit", registrarEnvio);
  navegar.mockReset();
  enviado.mockReset();
});

describe("barra lateral", () => {
  it("abre pelo botão e fecha pelo botão, pelo Esc e por clique fora", () => {
    render(<MenuLateral />);
    expect(barra()).toBeNull();

    abrir();
    clicar("button", "Fechar");
    expect(barra()).toBeNull();

    abrir();
    act(() => barra()!.close());
    expect(barra()).toBeNull();

    abrir();
    fireEvent.click(screen.getByRole("navigation"));
    expect(barra()).not.toBeNull();
    fireEvent.click(barra()!);
    expect(barra()).toBeNull();
  });

  it("marca a tela atual e desabilita o que ainda não existe", () => {
    render(<MenuLateral />);
    abrir();

    expect(screen.getByRole("link", { name: "Laudos" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Início" }).getAttribute("aria-current")).toBeNull();
    for (const nome of ["Meu perfil", "Configurações"]) {
      const item = screen.getByRole<HTMLButtonElement>("button", { name: new RegExp(nome) });
      expect(item.disabled).toBe(true);
      expect(item.textContent).toContain("Em breve");
    }
  });

  it("navega e sai direto fora da tela do laudo", () => {
    render(<MenuLateral />);
    abrir();
    clicar("link", "Início");
    expect(navegar).toHaveBeenCalledExactlyOnceWith("/exames");
    expect(barra()).toBeNull();

    abrir();
    clicar("button", "Sair");
    expect(enviado).toHaveBeenCalledExactlyOnceWith("/sair", "post");
    expect(confirmacao()).toBeNull();
  });

  it("volta fechada quando o Next mostra de novo uma tela que estava oculta", () => {
    const tela = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <MenuLateral />
      </Activity>
    );
    const { rerender } = render(tela("visible"));
    abrir();
    rerender(tela("hidden"));
    rerender(tela("visible"));
    expect(barra()).toBeNull();
  });
});

describe("confirmação na tela do laudo", () => {
  it.each([
    ["link", "Início", "/exames"],
    ["link", "Laudos", "/laudos"],
  ] as const)("%s %s só navega depois de confirmar", (papel, nome, destino) => {
    render(<MenuLateral confirmarSaida />);
    abrir();
    clicar(papel, nome);

    expect(barra()).toBeNull();
    expect(confirmacao()!.textContent).toContain("As alterações não salvas serão perdidas.");
    expect(navegar).not.toHaveBeenCalled();

    clicar("button", "Continuar");
    expect(navegar).toHaveBeenCalledExactlyOnceWith(destino);
    expect(confirmacao()).toBeNull();
  });

  it("Sair só encerra a sessão depois de confirmar", () => {
    render(<MenuLateral confirmarSaida />);
    abrir();
    clicar("button", "Sair");
    expect(confirmacao()).not.toBeNull();
    expect(enviado).not.toHaveBeenCalled();

    clicar("button", "Continuar");
    expect(enviado).toHaveBeenCalledExactlyOnceWith("/sair", "post");
  });

  it.each([
    ["Cancelar", () => clicar("button", "Cancelar")],
    ["Esc", () => act(() => confirmacao()!.close())],
  ])("%s mantém a tela", (_caso, desistir) => {
    render(<MenuLateral confirmarSaida />);
    for (const [papel, nome] of [
      ["link", "Início"],
      ["button", "Sair"],
    ] as const) {
      abrir();
      clicar(papel, nome);
      desistir();
      expect(confirmacao()).toBeNull();
    }
    expect(navegar).not.toHaveBeenCalled();
    expect(enviado).not.toHaveBeenCalled();
  });
});
