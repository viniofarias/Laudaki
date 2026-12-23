import { describe, expect, it } from "vitest";
import { carregarEntradasDeExemplo, carregarTemplateReal } from "./dadosDeTeste";
import { aplicarEntrada, criarLaudo } from "./motor";

// Seção 10: cada exemplo, isoladamente, sobre o template carregado no banco.
describe("consistência entre template do backend e entrada_motor.json", () => {
  const template = carregarTemplateReal();
  const entradas = carregarEntradasDeExemplo();

  it("há exemplos para verificar", () => {
    expect(entradas.length).toBeGreaterThan(0);
  });

  it.each(entradas)("aceita $estrutura_anatomica / $campo", (entrada) => {
    expect(() => aplicarEntrada(criarLaudo(template), entrada)).not.toThrow();
  });
});
