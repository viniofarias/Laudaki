import { describe, expect, it } from "vitest";
import { carregarTemplateReal } from "../../../motor/dadosDeTeste";
import { aplicarEntrada, criarLaudo } from "../../../motor/motor";
import type {
  CampoAchado,
  CampoSelecaoUnica,
  EscolhaOpcao,
  Placeholders,
} from "../../../motor/tipos";
import {
  alterarItem,
  alternarCaixa,
  completarNumero,
  descartarPlaceholders,
  escolherOpcao,
  lerNumero,
  montarEntrada,
  montarEntradaAchado,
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

describe("montagem da entrada do achado", () => {
  const cistos = template.estruturas_anatomicas
    .find((e) => e.identificador === "figado")
    ?.campos.find((c): c is CampoAchado => c.identificador === "cistos");
  if (!cistos) throw new Error("Achado cistos não existe");
  const linha = (segmento: string, dimensao: string) =>
    `- Imagem cística hepática, anecoica, de contornos regulares, localizada no segmento ${segmento} e medindo ${dimensao} cm.`;

  const comItens = (itens: Placeholders[]) => {
    const entrada = montarEntradaAchado(template.identificador, "figado", cistos, itens);
    const { analise, opiniao } = aplicarEntrada(criarLaudo(template), entrada).textos.figado;
    // A primeira linha é a do parênquima.
    return { entrada, achado: analise.split("\n").slice(1), opiniao };
  };

  it("sem itens, envia a lista vazia e o achado não aparece", () => {
    const { entrada, achado, opiniao } = comItens([]);
    expect(entrada).toEqual({
      tipo_exame: "abdome_total",
      estrutura_anatomica: "figado",
      campo: "cistos",
      placeholders: [],
    });
    expect(achado).toEqual([]);
    expect(opiniao).toBe("");
  });

  it("um item vazio mantém as marcações e usa a opinião no singular", () => {
    const { entrada, achado, opiniao } = comItens([{}]);
    expect(entrada.placeholders).toEqual([{}]);
    expect(achado).toEqual(["Cistos:", linha("{segmento}", "{dimensao}")]);
    expect(opiniao).toBe("Cisto hepático simples.");
  });

  it("vários itens vão completos, na ordem, com uma só opinião no plural", () => {
    const itens: Placeholders[] = [
      { segmento: "VI", dimensao: "1,5" },
      {},
      { segmento: "I", dimensao: "" },
    ];
    const { entrada, achado, opiniao } = comItens(itens);
    expect(entrada.placeholders).toEqual(itens);
    expect(achado).toEqual([
      "Cistos:",
      linha("VI", "1,5"),
      linha("{segmento}", "{dimensao}"),
      linha("I", "{dimensao}"),
    ]);
    expect(opiniao).toBe("Cistos hepáticos simples.");
  });

  it("alterarItem muda só o item indicado, sem tocar na lista recebida", () => {
    const itens: Placeholders[] = [{ segmento: "VI", dimensao: "1,5" }, { segmento: "I" }];
    expect(alterarItem(itens, 1, "dimensao", "2,0")).toEqual([
      { segmento: "VI", dimensao: "1,5" },
      { segmento: "I", dimensao: "2,0" },
    ]);
    expect(itens[1]).toEqual({ segmento: "I" });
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
