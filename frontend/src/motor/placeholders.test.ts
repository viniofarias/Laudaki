import { describe, expect, it } from "vitest";
import { formatarValor, preencher } from "./placeholders";

describe("placeholders (seção 6)", () => {
  it("formata texto simples como ele mesmo", () => {
    expect(formatarValor("VI")).toBe("VI");
  });

  it("formata lista de um item como o próprio item", () => {
    expect(formatarValor(["A"])).toBe("A");
  });

  it("formata lista de dois itens como 'A e B'", () => {
    expect(formatarValor(["A", "B"])).toBe("A e B");
  });

  it("formata lista de mais de dois itens como 'A, B, ... e N'", () => {
    expect(formatarValor(["A", "B", "C", "D"])).toBe("A, B, C e D");
  });

  it("preenche todas as ocorrências com o mesmo valor", () => {
    expect(preencher("{x} e {x}", { x: "1" })).toBe("1 e 1");
  });

  it("mantém a marcação quando o valor está ausente, vazio ou é lista vazia", () => {
    expect(preencher("{a} {b} {c}", { b: "", c: [] })).toBe("{a} {b} {c}");
    expect(preencher("{a}", undefined)).toBe("{a}");
  });
});
