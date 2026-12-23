import type { Op } from "quill";
import { describe, expect, it } from "vitest";
import { carregarTemplateReal } from "../../../motor/dadosDeTeste";
import { aplicarEntrada, criarLaudo } from "../../../motor/motor";
import type { EstruturaAnatomica, Template } from "../../../motor/tipos";
import { montarConteudo } from "./conteudo";

function estrutura(identificador: string, analise: string, opiniao = ""): EstruturaAnatomica {
  return {
    identificador,
    nome: identificador,
    campos: [
      {
        identificador: "condicoes",
        nome: "Condições",
        tipo_campo: "selecao_unica",
        controle: "radio",
        opcoes: [
          { identificador: "normal", constatacoes: { analise, opiniao: "" } },
          { identificador: "alterado", constatacoes: { analise: `${analise} Alterado.`, opiniao } },
        ],
      },
    ],
  };
}

function template(estruturas: EstruturaAnatomica[], dados: Partial<Template> = {}): Template {
  return {
    identificador: "exame",
    nome: "Exame",
    opiniao_padrao: "Exame normal.",
    estruturas_anatomicas: estruturas,
    ...dados,
  };
}

// Reagrupa as operações em linhas, com a marca de trecho de cada uma.
function linhas(ops: Op[]): { texto: string; trecho: unknown }[] {
  const resultado: { texto: string; trecho: unknown }[] = [];
  let texto = "";
  for (const { insert, attributes } of ops) {
    if (insert === "\n") {
      resultado.push({ texto, trecho: attributes?.trecho });
      texto = "";
    } else {
      texto += insert;
    }
  }
  return resultado;
}

describe("montarConteudo", () => {
  it("segue a ordem das estruturas do template, com um parágrafo marcado para cada", () => {
    const conteudo = montarConteudo(
      criarLaudo(template([estrutura("rim", "Rim normal."), estrutura("baco", "Baço normal.")])),
    );

    expect(linhas(conteudo)).toEqual([
      { texto: "Exame", trecho: undefined },
      { texto: "ANÁLISE:", trecho: undefined },
      { texto: "Rim normal.", trecho: "analise:rim" },
      { texto: "Baço normal.", trecho: "analise:baco" },
      { texto: "OPINIÃO:", trecho: undefined },
      { texto: "Exame normal.", trecho: "opiniao_padrao" },
    ]);
  });

  it("no template real, só as estruturas com texto geram parágrafo", () => {
    const conteudo = linhas(montarConteudo(criarLaudo(carregarTemplateReal())));

    expect(conteudo.map((l) => l.trecho).filter((t) => t !== undefined)).toEqual([
      "analise:figado",
      "analise:veia_porta",
      "analise:vias_biliares",
      "analise:pancreas",
      "opiniao_padrao",
    ]);
  });

  it("troca a opinião padrão pelas opiniões das estruturas, na ordem do template", () => {
    const base = template([
      estrutura("rim", "Rim.", "Opinião do rim."),
      estrutura("baco", "Baço.", "Opinião do baço."),
    ]);
    const alterar = (estrutura_anatomica: string) => ({
      tipo_exame: "exame",
      estrutura_anatomica,
      campo: "condicoes",
      opcoes: { identificador: "alterado" },
    });
    const laudo = aplicarEntrada(aplicarEntrada(criarLaudo(base), alterar("baco")), alterar("rim"));

    const conteudo = linhas(montarConteudo(laudo));
    expect(conteudo.slice(conteudo.findIndex((l) => l.texto === "OPINIÃO:") + 1)).toEqual([
      { texto: "Opinião do rim.", trecho: "opiniao:rim" },
      { texto: "Opinião do baço.", trecho: "opiniao:baco" },
    ]);
  });

  it("marca todas as linhas de um trecho com várias linhas", () => {
    const conteudo = montarConteudo(criarLaudo(template([estrutura("rim", "Achados:\nCisto.")])));

    expect(linhas(conteudo).filter((l) => l.trecho === "analise:rim")).toEqual([
      { texto: "Achados:", trecho: "analise:rim" },
      { texto: "Cisto.", trecho: "analise:rim" },
    ]);
  });

  it("mantém caracteres de HTML como texto, sem interpretar nem escapar", () => {
    const html = '<img src=x onerror="alert(1)"> <b>a</b> &amp; 2 < 3';
    const conteudo = montarConteudo(
      criarLaudo(template([estrutura("rim", html)], { nome: html, opiniao_padrao: html })),
    );

    expect(conteudo.filter((op) => op.insert === html)).toHaveLength(3);
    expect(conteudo.every((op) => typeof op.insert === "string")).toBe(true);
  });
});
