import { describe, expect, it } from "vitest";
import { filtrarExames, type Exame } from "./exames";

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
