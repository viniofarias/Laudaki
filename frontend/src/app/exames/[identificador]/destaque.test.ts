import { describe, expect, it } from "vitest";
import { regraDeDestaque } from "./destaque";

const trechosCitados = (regra: string) =>
  new Set([...regra.matchAll(/\[data-trecho="([^"]*)"\]/g)].map(([, trecho]) => trecho));

describe("regraDeDestaque", () => {
  it("alcança só a Análise e a Opinião da estrutura, sem a opinião padrão", () => {
    expect(trechosCitados(regraDeDestaque("figado"))).toEqual(
      new Set(["analise:figado", "opiniao:figado"]),
    );
  });

  it("não deixa o identificador encerrar o seletor, a regra ou o elemento style", () => {
    const regra = regraDeDestaque('x"] {} </style> \\ * { color: red; }');
    const semSeletores = regra.replace(/\[data-trecho="[^"]*"\]/g, "S");

    expect(semSeletores).toBe(regraDeDestaque("x").replace(/\[data-trecho="[^"]*"\]/g, "S"));
    expect([...trechosCitados(regra)].join()).not.toMatch(/[<>{};]/);
  });
});
