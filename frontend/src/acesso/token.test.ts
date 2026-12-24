import { describe, expect, it } from "vitest";
import { lerToken } from "./token";
import { criarToken, segundosAPartirDeAgora } from "./tokenDeTeste";

describe("lerToken", () => {
  it("devolve o nome, com acentos, e a validade", () => {
    const exp = segundosAPartirDeAgora(60);

    expect(lerToken(criarToken({ name: "Médica Conceição", exp }))).toEqual({
      nome: "Médica Conceição",
      expiraEm: new Date(exp * 1000),
    });
  });

  it("recusa token expirado", () => {
    const exp = segundosAPartirDeAgora(-1);
    expect(lerToken(criarToken({ name: "Médica", exp }))).toBeNull();
  });

  it.each([
    ["ausente", undefined],
    ["vazio", ""],
    ["sem partes", "abc"],
    ["conteúdo que não é JSON", "a.b.c"],
    ["sem validade", criarToken({ name: "Médica" })],
    ["sem nome", criarToken({ exp: segundosAPartirDeAgora(60) })],
  ])("recusa token malformado: %s", (_caso, token) => {
    expect(lerToken(token)).toBeNull();
  });
});
