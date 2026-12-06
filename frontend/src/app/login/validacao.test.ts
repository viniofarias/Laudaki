import { describe, expect, it } from "vitest";
import { validarLogin } from "./validacao";

describe("validarLogin", () => {
  it("exige e-mail e senha", () => {
    expect(validarLogin({ email: "", senha: "" })).toEqual({
      email: "Informe o e-mail.",
      senha: "Informe a senha.",
    });
  });

  it("trata e-mail só com espaços como vazio", () => {
    expect(validarLogin({ email: "   ", senha: "x" }).email).toBe("Informe o e-mail.");
  });

  it.each(["medico", "medico@", "medico@clinica", "med ico@clinica.com"])(
    "rejeita e-mail mal formado: %s",
    (email) => {
      expect(validarLogin({ email, senha: "x" }).email).toBe("Informe um e-mail válido.");
    },
  );

  it("aceita e-mail válido com espaços nas pontas", () => {
    expect(validarLogin({ email: "  medico@clinica.com ", senha: "x" })).toEqual({});
  });
});
