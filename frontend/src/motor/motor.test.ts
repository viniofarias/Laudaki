import { describe, expect, it } from "vitest";
import { carregarTemplateReal } from "./dadosDeTeste";
import { aplicarEntrada, criarLaudo, ErroMotor, gerarTextos, type Laudo } from "./motor";
import type { EntradaMotor, Template } from "./tipos";

const template = carregarTemplateReal();

const FIGADO_NORMAL =
  "Fígado com forma, dimensões e contornos preservados. Parênquima hepático com ecotextura homogênea.";
const VEIA_PORTA_NORMAL = "Veia porta pérvia, de calibre preservado.";
const VIAS_BILIARES_NORMAL = "Vias biliares intra e extra-hepáticas sem sinais de dilatação.";
const PANCREAS_NORMAL = "Pâncreas com morfologia e ecotextura normais.";
const PANCREAS_HETEROGENEO = "Pâncreas com morfologia normal e ecotextura difusamente heterogênea.";
const OPINIAO_PANCREAS_HETEROGENEO = "Alteração da ecotextura pancreática.";
const OPINIAO_PADRAO = "Estudo ultrassonográfico sem alterações significativas.";
const ANALISE_INICIAL = [FIGADO_NORMAL, VEIA_PORTA_NORMAL, VIAS_BILIARES_NORMAL, PANCREAS_NORMAL].join(
  "\n\n",
);

function entrada(
  estrutura: string,
  campo: string,
  resto: Pick<EntradaMotor, "opcoes" | "placeholders"> = {},
): EntradaMotor {
  return { tipo_exame: "abdome_total", estrutura_anatomica: estrutura, campo, ...resto };
}

function aplicar(...entradas: EntradaMotor[]): Laudo {
  return entradas.reduce((laudo, e) => aplicarEntrada(laudo, e), criarLaudo(template));
}

function paragrafos(laudo: Laudo): string[] {
  return gerarTextos(laudo).analise.split("\n\n");
}

function paragrafoDe(laudo: Laudo, inicio: string): string | undefined {
  return paragrafos(laudo).find((p) => p.startsWith(inicio));
}

const pancreas = (identificador: string) =>
  entrada("pancreas", "morfologia_ecotextura", { opcoes: { identificador } });
const visualizacaoParcial = entrada("pancreas", "visualizacao", { opcoes: { identificador: "true" } });
const veiaPortaAumentada = entrada("veia_porta", "condicoes", {
  opcoes: { identificador: "aumentada" },
  placeholders: [{ dimensao: "6,0" }],
});
const viasBiliaresDilatadas = (tipo: string[], graduacao = "Leve") =>
  entrada("vias_biliares", "condicoes", {
    opcoes: { identificador: "dilatado" },
    placeholders: [{ graduacao, tipo }],
  });
const coledoco = (marcado: boolean) =>
  entrada("vias_biliares", "coledoco", {
    opcoes: { identificador: String(marcado) },
    placeholders: marcado ? [{ dimensao: "3,0" }] : [],
  });
const esteatoseGrauI = entrada("figado", "parenquima_hepatico", {
  opcoes: {
    identificador: "esteatose",
    campos_filhos: [
      { identificador: "dimensoes_aumentadas_esteatose", opcoes: { identificador: "true" } },
      { identificador: "graduacao_esteatose", opcoes: { identificador: "grau_i" } },
    ],
  },
});
const hemangiomas = (...segmentos: string[]) =>
  entrada("figado", "hemangiomas", {
    placeholders: segmentos.map((segmento, i) => ({ segmento, dimensao: `${i + 1},0` })),
  });
const linhaHemangioma = (segmento: string, dimensao: string) =>
  `- Imagem nodular hepática hiperecogênica, de contornos regulares, localizada no segmento ${segmento} e medindo ${dimensao} cm.`;

const FIGADO_ESTEATOSE_GRAU_I =
  "Fígado de dimensões aumentadas e bordos rombos. Parênquima hepático com ecotextura homogênea. Leve aumento difuso da ecogenicidade hepática.";
const OPINIAO_ESTEATOSE_GRAU_I =
  "Discreto aumento difuso da ecogenicidade hepática, podendo corresponder a esteatose de classificação ecográfica leve (grau I).";
const OPINIAO_VEIA_PORTA_AUMENTADA = "Veia porta pérvia e de calibre aumentado.";

describe("papel do motor (seção 1)", () => {
  it("ignora nome e descricao do template e das estruturas", () => {
    const renomeado: Template = structuredClone(template);
    renomeado.nome = "Outro nome";
    renomeado.descricao = "Outra descrição";
    for (const estrutura of renomeado.estruturas_anatomicas) estrutura.nome = "X";

    const laudo = aplicarEntrada(criarLaudo(renomeado), pancreas("heterogeneo"));
    expect(gerarTextos(laudo)).toEqual(gerarTextos(aplicar(pancreas("heterogeneo"))));
  });

  it("não gera parágrafo para estrutura sem campos", () => {
    expect(paragrafos(criarLaudo(template))).toHaveLength(4);
  });

  it("serve a outro template com o mesmo núcleo", () => {
    const laudo = aplicarEntrada(criarLaudo(templateMinimo), {
      tipo_exame: "exame_minimo",
      estrutura_anatomica: "orgao",
      campo: "achado_extra",
      opcoes: { identificador: "true" },
    });
    expect(gerarTextos(laudo)).toEqual({
      analise: "Órgão normal. Achado extra presente.",
      opiniao: "Achado extra.",
    });
  });
});

// Template mínimo: o real tem `false` sempre como primeira opção das caixas, o que não
// distingue "padrão = false" de "padrão = primeira opção".
const templateMinimo: Template = {
  identificador: "exame_minimo",
  nome: "Exame mínimo",
  opiniao_padrao: "Sem alterações.",
  estruturas_anatomicas: [
    {
      identificador: "orgao",
      nome: "Órgão",
      campos: [
        {
          identificador: "aspecto",
          nome: "Aspecto",
          tipo_campo: "selecao_unica",
          controle: "radio",
          opcoes: [
            { identificador: "normal", constatacoes: { analise: "Órgão normal.", opiniao: "" } },
          ],
        },
        {
          identificador: "achado_extra",
          nome: "Achado extra",
          tipo_campo: "selecao_unica",
          controle: "checkbox",
          opcoes: [
            {
              identificador: "true",
              constatacoes: { analise: "Achado extra presente.", opiniao: "Achado extra." },
            },
            { identificador: "false", constatacoes: { analise: "", opiniao: "" } },
          ],
        },
      ],
    },
  ],
};

describe("laudo inicial (seção 2)", () => {
  it("nasce com a primeira opção de cada seleção única e as caixas desmarcadas", () => {
    expect(gerarTextos(criarLaudo(template)).analise).toBe(ANALISE_INICIAL);
  });

  it("marca a caixa de seleção como false mesmo que true venha primeiro", () => {
    expect(gerarTextos(criarLaudo(templateMinimo))).toEqual({
      analise: "Órgão normal.",
      opiniao: "Sem alterações.",
    });
  });

  it("nasce sem achados", () => {
    expect(gerarTextos(criarLaudo(template)).analise).not.toContain("Hemangiomas:");
  });

  it("começa com a opiniao_padrao", () => {
    expect(gerarTextos(criarLaudo(template)).opiniao).toBe(OPINIAO_PADRAO);
  });
});

describe("edição por campo (seção 3)", () => {
  it("substitui só o fragmento do campo alterado e mantém o resto do parágrafo", () => {
    const comVisualizacao = aplicar(pancreas("heterogeneo"), visualizacaoParcial);
    expect(paragrafoDe(comVisualizacao, "Pâncreas")).toBe(
      `${PANCREAS_HETEROGENEO} Parcialmente caracterizado.`,
    );

    const voltaAoNormal = aplicarEntrada(comVisualizacao, pancreas("normal"));
    expect(paragrafoDe(voltaAoNormal, "Pâncreas")).toBe(
      `${PANCREAS_NORMAL} Parcialmente caracterizado.`,
    );
    expect(paragrafos(voltaAoNormal).slice(0, 3)).toEqual([
      FIGADO_NORMAL,
      VEIA_PORTA_NORMAL,
      VIAS_BILIARES_NORMAL,
    ]);
  });

  it("reescreve só os textos da estrutura informada na entrada", () => {
    const antes = aplicar(esteatoseGrauI, veiaPortaAumentada);
    const depois = aplicarEntrada(antes, pancreas("heterogeneo"));

    expect(depois.textos.pancreas).toEqual({
      analise: PANCREAS_HETEROGENEO,
      opiniao: OPINIAO_PANCREAS_HETEROGENEO,
    });
    // toBe compara a referência: as demais estruturas reaproveitam o objeto já escrito.
    for (const { identificador } of template.estruturas_anatomicas) {
      if (identificador === "pancreas") continue;
      expect(depois.textos[identificador]).toBe(antes.textos[identificador]);
    }
  });

  it("não altera o laudo anterior", () => {
    const inicial = criarLaudo(template);
    aplicarEntrada(inicial, pancreas("heterogeneo"));
    expect(gerarTextos(inicial).analise).toBe(ANALISE_INICIAL);
  });
});

describe("entrada do motor (seção 4)", () => {
  it("substitui tudo o que havia no campo, inclusive placeholders", () => {
    const laudo = aplicar(
      viasBiliaresDilatadas(["intra-hepática"]),
      entrada("vias_biliares", "condicoes", { opcoes: { identificador: "dilatado" } }),
    );
    expect(paragrafoDe(laudo, "Dilatação")).toBe("Dilatação {graduacao} das vias biliares {tipo}.");
  });
});

describe("seleção única (seção 5.1)", () => {
  it("trocar a opção substitui o texto do campo", () => {
    const laudo = aplicar(pancreas("heterogeneo"), pancreas("lipossubstituido"));
    expect(paragrafoDe(laudo, "Pâncreas")).toBe(
      "Pâncreas com morfologia normal, apresentando-se difusamente lipossubstituído.",
    );
    expect(gerarTextos(laudo).opiniao).toBe("Pâncreas lipossubstituído.");
  });

  it("opção composta aplica os textos dos campos filhos", () => {
    const laudo = aplicar(esteatoseGrauI);
    expect(paragrafos(laudo)[0]).toBe(FIGADO_ESTEATOSE_GRAU_I);
    expect(gerarTextos(laudo).opiniao).toBe(OPINIAO_ESTEATOSE_GRAU_I);
  });

  it("a ordem dos filhos na entrada não importa", () => {
    const filhos = esteatoseGrauI.opcoes?.campos_filhos ?? [];
    const invertida = entrada("figado", "parenquima_hepatico", {
      opcoes: { identificador: "esteatose", campos_filhos: [...filhos].reverse() },
    });
    expect(gerarTextos(aplicar(invertida))).toEqual(gerarTextos(aplicar(esteatoseGrauI)));
  });

  it("os filhos saem do laudo quando a opção composta deixa de ser escolhida", () => {
    const laudo = aplicar(
      esteatoseGrauI,
      entrada("figado", "parenquima_hepatico", { opcoes: { identificador: "normal" } }),
    );
    expect(gerarTextos(laudo)).toEqual({ analise: ANALISE_INICIAL, opiniao: OPINIAO_PADRAO });
  });
});

describe("caixa de seleção (seção 5.2)", () => {
  it("desmarcar remove o texto do campo", () => {
    const marcado = aplicar(coledoco(true));
    expect(paragrafoDe(marcado, "Vias biliares")).toBe(
      `${VIAS_BILIARES_NORMAL} O colédoco mede cerca de 3,0 cm.`,
    );
    const desmarcado = aplicarEntrada(marcado, coledoco(false));
    expect(paragrafoDe(desmarcado, "Vias biliares")).toBe(VIAS_BILIARES_NORMAL);
  });
});

describe("achado (seção 5.3)", () => {
  it("um objeto aplica a opção unico", () => {
    expect(gerarTextos(aplicar(hemangiomas("VI"))).opiniao).toBe(
      "Imagem nodular hepática com as características acima descritas, indeterminada ao método, mais comumente relacionada a hemangioma.",
    );
  });

  it("mais de um objeto aplica multiplos, com a opinião uma só vez", () => {
    expect(gerarTextos(aplicar(hemangiomas("VI", "I"))).opiniao).toBe(
      "Imagens nodulares hepáticas com as características acima descritas, indeterminadas ao método, mais comumente relacionadas a hemangiomas.",
    );
  });

  it("escreve a introdução e uma linha por objeto, na ordem recebida", () => {
    expect(paragrafos(aplicar(hemangiomas("VI", "I")))[0]).toBe(
      [FIGADO_NORMAL, "Hemangiomas:", linhaHemangioma("VI", "1,0"), linhaHemangioma("I", "2,0")].join(
        "\n",
      ),
    );
  });

  it("lista vazia remove o achado da Análise e da Opinião", () => {
    const laudo = aplicar(hemangiomas("VI"), entrada("figado", "hemangiomas", { placeholders: [] }));
    expect(gerarTextos(laudo)).toEqual({ analise: ANALISE_INICIAL, opiniao: OPINIAO_PADRAO });
  });
});

describe("placeholders (seção 6)", () => {
  it("o mesmo valor preenche a Análise e a Opinião", () => {
    const texto = "Dilatação Leve das vias biliares intra-hepática e extra-hepática.";
    const laudo = aplicar(viasBiliaresDilatadas(["intra-hepática", "extra-hepática"]));
    expect(paragrafoDe(laudo, "Dilatação")).toBe(texto);
    expect(gerarTextos(laudo).opiniao).toBe(texto);
  });

  it.each([
    [["intra-hepática"], "intra-hepática"],
    [["intra-hepática", "extra-hepática"], "intra-hepática e extra-hepática"],
    [["intra-hepática", "extra-hepática", "hilar"], "intra-hepática, extra-hepática e hilar"],
  ])("lista %j vira '%s'", (tipo, esperado) => {
    expect(paragrafoDe(aplicar(viasBiliaresDilatadas(tipo)), "Dilatação")).toBe(
      `Dilatação Leve das vias biliares ${esperado}.`,
    );
  });

  it("placeholder ausente ou vazio mantém a marcação", () => {
    const vazio = aplicar(viasBiliaresDilatadas([], ""));
    expect(paragrafoDe(vazio, "Dilatação")).toBe("Dilatação {graduacao} das vias biliares {tipo}.");
    const semObjeto = aplicar(
      entrada("veia_porta", "condicoes", { opcoes: { identificador: "aumentada" } }),
    );
    expect(paragrafoDe(semObjeto, "Veia porta")).toBe(
      "Veia porta pérvia, de calibre aumentado, medindo {dimensao} cm.",
    );
  });

  it("placeholder enviado que não existe nos textos aplicados é erro", () => {
    const laudo = criarLaudo(template);
    expect(() =>
      aplicarEntrada(
        laudo,
        entrada("veia_porta", "condicoes", {
          opcoes: { identificador: "aumentada" },
          placeholders: [{ foo: "1" }],
        }),
      ),
    ).toThrow(/"foo"/);
    expect(() =>
      aplicarEntrada(
        laudo,
        entrada("vias_biliares", "coledoco", {
          opcoes: { identificador: "false" },
          placeholders: [{ dimensao: "3,0" }],
        }),
      ),
    ).toThrow(/"dimensao"/);
  });
});

describe("ordem de montagem (seção 7)", () => {
  it("a Análise segue a ordem do template, não a das chamadas", () => {
    const laudo = aplicar(pancreas("heterogeneo"), veiaPortaAumentada);
    expect(gerarTextos(laudo).analise).toBe(
      [
        FIGADO_NORMAL,
        "Veia porta pérvia, de calibre aumentado, medindo 6,0 cm.",
        VIAS_BILIARES_NORMAL,
        PANCREAS_HETEROGENEO,
      ].join("\n\n"),
    );
  });

  it("o achado começa em nova linha depois dos fragmentos da estrutura", () => {
    expect(paragrafos(aplicar(hemangiomas("VI")))[0]).toBe(
      `${FIGADO_NORMAL}\nHemangiomas:\n${linhaHemangioma("VI", "1,0")}`,
    );
  });

  it("separa os parágrafos por linha em branco, sem parágrafos vazios", () => {
    expect(paragrafos(criarLaudo(template)).every((p) => p.trim() !== "")).toBe(true);
  });

  it("a Opinião segue a ordem do template, uma estrutura por linha", () => {
    const laudo = aplicar(pancreas("heterogeneo"), veiaPortaAumentada, esteatoseGrauI);
    expect(gerarTextos(laudo).opiniao).toBe(
      [OPINIAO_ESTEATOSE_GRAU_I, OPINIAO_VEIA_PORTA_AUMENTADA, OPINIAO_PANCREAS_HETEROGENEO].join(
        "\n",
      ),
    );
  });

  it("junta em um só parágrafo as opiniões dos campos da mesma estrutura", () => {
    const cistos = entrada("figado", "cistos", { placeholders: [{}] });
    const calculo = entrada("vias_biliares", "calculo_obstrutivo", {
      opcoes: { identificador: "true" },
    });
    const laudo = aplicar(
      calculo,
      cistos,
      viasBiliaresDilatadas(["intra-hepáticas"], "leve"),
      esteatoseGrauI,
    );
    expect(gerarTextos(laudo).opiniao).toBe(
      [
        `${OPINIAO_ESTEATOSE_GRAU_I} Cisto hepático simples.`,
        "Dilatação leve das vias biliares intra-hepáticas. Cálculo obstrutivo encontrado.",
      ].join("\n"),
    );
  });
});

describe("Opinião e maiúsculas (seção 8)", () => {
  it("a opiniao_padrao some com uma opinião e volta quando tudo retorna ao normal", () => {
    const alterado = aplicar(pancreas("heterogeneo"));
    expect(gerarTextos(alterado).opiniao).toBe(OPINIAO_PANCREAS_HETEROGENEO);
    expect(gerarTextos(aplicarEntrada(alterado, pancreas("normal"))).opiniao).toBe(OPINIAO_PADRAO);
  });

  it("opiniões vazias não somam conteúdo", () => {
    expect(gerarTextos(aplicar(coledoco(true))).opiniao).toBe(OPINIAO_PADRAO);
  });

  it("não altera maiúsculas e minúsculas dos valores recebidos", () => {
    const laudo = aplicar(viasBiliaresDilatadas(["intra-hepática"]));
    expect(gerarTextos(laudo).opiniao).toBe("Dilatação Leve das vias biliares intra-hepática.");
  });
});

describe("erros (seção 9)", () => {
  const laudo = criarLaudo(template);
  const recusa = (e: EntradaMotor) => () => aplicarEntrada(laudo, e);

  it.each([
    ["tipo de exame", { ...pancreas("normal"), tipo_exame: "torax" }, "torax"],
    ["estrutura anatômica", { ...pancreas("normal"), estrutura_anatomica: "rim" }, "rim"],
    ["campo", { ...pancreas("normal"), campo: "inexistente" }, "inexistente"],
    ["opção", pancreas("trombose"), "trombose"],
    [
      "campo filho",
      entrada("figado", "parenquima_hepatico", {
        opcoes: {
          identificador: "esteatose",
          campos_filhos: [
            ...(esteatoseGrauI.opcoes?.campos_filhos ?? []),
            { identificador: "fantasma", opcoes: { identificador: "true" } },
          ],
        },
      }),
      "fantasma",
    ],
  ])("recusa %s inexistente", (_tipo, e, identificador) => {
    expect(recusa(e)).toThrow(ErroMotor);
    expect(recusa(e)).toThrow(`"${identificador}"`);
  });

  it("recusa opção composta sem a escolha de um campo filho", () => {
    const semFilho = entrada("figado", "parenquima_hepatico", {
      opcoes: {
        identificador: "esteatose",
        campos_filhos: [{ identificador: "graduacao_esteatose", opcoes: { identificador: "grau_i" } }],
      },
    });
    expect(recusa(semFilho)).toThrow(ErroMotor);
    expect(recusa(semFilho)).toThrow('"dimensoes_aumentadas_esteatose"');
  });

  it("recusa entrada fora do formato do tipo de campo", () => {
    const doisObjetos = entrada("veia_porta", "condicoes", {
      opcoes: { identificador: "aumentada" },
      placeholders: [{ dimensao: "1,0" }, { dimensao: "2,0" }],
    });
    const selecaoSemOpcao = entrada("veia_porta", "condicoes");
    const achadoComOpcao = entrada("figado", "hemangiomas", {
      opcoes: { identificador: "unico" },
      placeholders: [{ segmento: "VI", dimensao: "1,0" }],
    });
    for (const e of [doisObjetos, selecaoSemOpcao, achadoComOpcao]) {
      expect(recusa(e)).toThrow(ErroMotor);
    }
  });

  it("na recusa, o laudo permanece exatamente como estava", () => {
    const alterado = aplicar(pancreas("heterogeneo"), hemangiomas("VI"));
    const copia = structuredClone(alterado);
    const textos = gerarTextos(alterado);
    expect(() => aplicarEntrada(alterado, pancreas("trombose"))).toThrow(ErroMotor);
    expect(alterado).toEqual(copia);
    expect(gerarTextos(alterado)).toEqual(textos);
  });
});
