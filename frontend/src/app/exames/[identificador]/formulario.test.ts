import { describe, expect, it } from "vitest";
import { carregarTemplateReal } from "../../../motor/dadosDeTeste";
import { aplicarEntrada, criarLaudo } from "../../../motor/motor";
import type { CampoSelecaoUnica, EscolhaOpcao, Placeholders } from "../../../motor/tipos";
import {
  alternarCaixa,
  completarNumero,
  descartarPlaceholders,
  escolherOpcao,
  lerNumero,
  montarEntrada,
  somarPasso,
  trocarFilho,
} from "./formulario";

const template = carregarTemplateReal();

function campoReal(estrutura: string, identificador: string): CampoSelecaoUnica {
  const campo = template.estruturas_anatomicas
    .find((e) => e.identificador === estrutura)
    ?.campos.find((c) => c.identificador === identificador);
  if (campo?.tipo_campo !== "selecao_unica") throw new Error(`Campo ${identificador} não existe`);
  return campo;
}

const parenquima = campoReal("figado", "parenquima_hepatico");
const viasBiliares = campoReal("vias_biliares", "condicoes");
const coledoco = campoReal("vias_biliares", "coledoco");

// Toda entrada montada pelo formulário tem de ser aceita pelo motor.
function textosApos(
  estrutura: string,
  campo: CampoSelecaoUnica,
  opcoes: EscolhaOpcao,
  valores: Placeholders = {},
) {
  const entrada = montarEntrada(template.identificador, estrutura, campo, { opcoes, valores });
  return { entrada, textos: aplicarEntrada(criarLaudo(template), entrada).textos[estrutura] };
}

describe("montagem da entrada do motor", () => {
  it("opção folha envia só a opção", () => {
    const { entrada, textos } = textosApos(
      "figado",
      parenquima,
      escolherOpcao(parenquima, "cirrose"),
    );
    expect(entrada).toEqual({
      tipo_exame: "abdome_total",
      estrutura_anatomica: "figado",
      campo: "parenquima_hepatico",
      opcoes: { identificador: "cirrose" },
      placeholders: [],
    });
    expect(textos.opiniao).toBe("Sinais de hepatopatia parenquimatosa crônica.");
  });

  it("opção composta leva todos os campos filhos na opção padrão", () => {
    const { entrada } = textosApos("figado", parenquima, escolherOpcao(parenquima, "esteatose"));
    expect(entrada.opcoes).toEqual({
      identificador: "esteatose",
      campos_filhos: [
        { identificador: "dimensoes_aumentadas_esteatose", opcoes: { identificador: "false" } },
        { identificador: "graduacao_esteatose", opcoes: { identificador: "nao_graduar" } },
      ],
    });
  });

  it("alterar um campo filho preserva os outros", () => {
    const aumentada = trocarFilho(
      escolherOpcao(parenquima, "esteatose"),
      "dimensoes_aumentadas_esteatose",
      { identificador: "true" },
    );
    const { textos } = textosApos(
      "figado",
      parenquima,
      trocarFilho(aumentada, "graduacao_esteatose", { identificador: "grau_i" }),
    );
    expect(textos.analise).toBe(
      "Fígado de dimensões aumentadas e bordos rombos. Parênquima hepático com ecotextura homogênea. Leve aumento difuso da ecogenicidade hepática.",
    );
  });

  it("envia os placeholders de texto e de lista em um único objeto", () => {
    const valores = { graduacao: "leve", tipo: ["intra-hepáticas", "extra-hepáticas"] };
    const { entrada, textos } = textosApos(
      "vias_biliares",
      viasBiliares,
      escolherOpcao(viasBiliares, "dilatado"),
      valores,
    );
    expect(entrada.placeholders).toEqual([valores]);
    expect(textos.opiniao).toBe(
      "Dilatação leve das vias biliares intra-hepáticas e extra-hepáticas.",
    );
  });

  it("placeholder não preenchido ou esvaziado mantém a marcação", () => {
    const { textos } = textosApos(
      "vias_biliares",
      viasBiliares,
      escolherOpcao(viasBiliares, "dilatado"),
      { graduacao: "", tipo: [] },
    );
    expect(textos.analise).toBe("Dilatação {graduacao} das vias biliares {tipo}.");
  });

  it("descarta os placeholders da opção anterior", () => {
    const { entrada } = textosApos("vias_biliares", coledoco, escolherOpcao(coledoco, "false"), {
      dimensao: "3,0",
    });
    expect(entrada.placeholders).toEqual([]);
  });

  it("encontra os placeholders declarados nas opções dos campos filhos", () => {
    const pai: CampoSelecaoUnica = {
      ...viasBiliares,
      opcoes: [{ identificador: "composta", nome: "Composta", campos_filhos: [coledoco] }],
    };
    const opcoes = trocarFilho(escolherOpcao(pai, "composta"), "coledoco", {
      identificador: "true",
    });
    const valores = { dimensao: "3,0", graduacao: "leve" };

    expect(montarEntrada("exame", "estrutura", pai, { opcoes, valores }).placeholders).toEqual([
      { dimensao: "3,0" },
    ]);
  });
});

describe("descartarPlaceholders", () => {
  it("ao trocar um campo filho, tira só os valores dele", () => {
    const valores = { dimensao: "3,0", graduacao: "leve" };
    expect(descartarPlaceholders(coledoco, { identificador: "true" }, valores)).toEqual({
      graduacao: "leve",
    });
  });
});

describe("alternarCaixa", () => {
  it("mantém a ordem do template e desmarca o que já estava marcado", () => {
    const opcoes = ["a", "b", "c"];
    expect(alternarCaixa(opcoes, ["c"], "a")).toEqual(["a", "c"]);
    expect(alternarCaixa(opcoes, ["a", "c"], "a")).toEqual(["c"]);
  });
});

describe("campo de número", () => {
  it.each(["", "6", "6,", "6,05", ",5"])("aceita %j", (texto) => {
    expect(lerNumero(texto)).toBe(texto);
  });

  it("troca o ponto decimal por vírgula", () => {
    expect(lerNumero("6.5")).toBe("6,5");
  });

  it.each(["a", "6a", "-1", "1e3", "6,0,5", "6 5", "<b>"])("recusa %j", (texto) => {
    expect(lerNumero(texto)).toBeNull();
  });

  it.each([
    ["", 1, "1"],
    ["6", 1, "7"],
    ["6,5", 1, "7,5"],
    ["6,0", -1, "5,0"],
    ["9,05", 1, "10,05"],
    ["6,", 1, "7"],
  ] as const)("de %j com passo %i vai a %j", (numero, passo, esperado) => {
    expect(somarPasso(numero, passo)).toBe(esperado);
  });

  it("não passa de zero para baixo", () => {
    expect(somarPasso("", -1)).toBe("");
    expect(somarPasso("0,5", -1)).toBe("0,5");
  });

  it("completa o número deixado pela metade", () => {
    expect(["6,", ",5", ",", "6,0", ""].map(completarNumero)).toEqual(["6", "0,5", "", "6,0", ""]);
  });
});
