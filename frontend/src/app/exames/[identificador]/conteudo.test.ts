import type { Op } from "quill";
import Delta from "quill-delta";
import { describe, expect, it } from "vitest";
import { carregarTemplateReal } from "../../../motor/dadosDeTeste";
import { aplicarEntrada, criarLaudo, type Laudo } from "../../../motor/motor";
import type { EstruturaAnatomica, Placeholders, Template } from "../../../motor/tipos";
import {
  montarConteudo,
  substituirTrechos,
  trechosAlterados,
  trechosPresentes,
} from "./conteudo";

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

describe("substituirTrechos", () => {
  const base = template([
    estrutura("rim", "Rim.", "Opinião do rim."),
    estrutura("baco", "Baço.", "Opinião do baço."),
    estrutura("aorta", "Aorta.", "Opinião da aorta."),
  ]);
  const inicial = criarLaudo(base);

  function escolher(laudo: Laudo, estrutura_anatomica: string, identificador: string): Laudo {
    return aplicarEntrada(laudo, {
      tipo_exame: "exame",
      estrutura_anatomica,
      campo: "condicoes",
      opcoes: { identificador },
    });
  }

  function substituir(editor: Op[], anterior: Laudo, novo: Laudo, alterada: string): Op[] {
    const { mudanca } = substituirTrechos(editor, anterior, novo, alterada);
    return new Delta(editor).compose(new Delta(mudanca)).ops;
  }

  // Simula o usuário apagando linhas inteiras no editor.
  function apagar(ops: Op[], ...textos: string[]): Op[] {
    return new Delta(ops).reduce<{ saida: Op[]; pular: boolean }>(
      ({ saida, pular }, op) => {
        if (pular) return { saida, pular: false };
        if (textos.includes(String(op.insert))) return { saida, pular: true };
        return { saida: [...saida, op], pular: false };
      },
      { saida: [], pular: false },
    ).saida;
  }

  const textos = (ops: Op[]) => linhas(ops).map((l) => l.texto);

  it("equivale a montar o laudo novo quando não há edição manual", () => {
    let laudo = inicial;
    let editor = montarConteudo(laudo);
    const passos = [
      ["baco", "alterado"],
      ["rim", "alterado"],
      ["aorta", "alterado"],
      ["baco", "normal"],
      ["rim", "normal"],
      ["aorta", "normal"],
    ];
    for (const [alterada, opcao] of passos) {
      const novo = escolher(laudo, alterada, opcao);
      editor = substituir(editor, laudo, novo, alterada);
      expect(editor).toEqual(new Delta(montarConteudo(novo)).ops);
      laudo = novo;
    }
  });

  it("preserva texto e formatação manuais das outras estruturas e descarta os da editada", () => {
    const editor: Op[] = montarConteudo(inicial).map((op) => {
      if (op.insert === "Baço.") return { insert: "Baço editado.", attributes: { bold: true } };
      if (op.insert === "Rim.") return { insert: "Rim editado." };
      return op;
    });

    const resultado = substituir(editor, inicial, escolher(inicial, "rim", "alterado"), "rim");

    expect(resultado).toContainEqual({ insert: "Baço editado.", attributes: { bold: true } });
    expect(textos(resultado)).toEqual([
      "Exame",
      "ANÁLISE:",
      "Rim. Alterado.",
      "Baço editado.",
      "Aorta.",
      "OPINIÃO:",
      "Opinião do rim.",
    ]);
  });

  it("não toca na opinião padrão editada enquanto ela continua valendo", () => {
    const editor = montarConteudo(inicial).map((op) =>
      op.insert === "Exame normal." ? { insert: "Exame normal, editado." } : op,
    );
    const { mudanca, trechos } = substituirTrechos(
      editor,
      inicial,
      escolher(inicial, "rim", "normal"),
      "rim",
    );

    expect(trechos).not.toContain("opiniao_padrao");
    expect(textos(new Delta(editor).compose(new Delta(mudanca)).ops)).toContain(
      "Exame normal, editado.",
    );
  });

  it.each([
    ["rim", "Rim.", ["Rim. Alterado.", "Baço.", "Aorta."]],
    ["baco", "Baço.", ["Rim.", "Baço. Alterado.", "Aorta."]],
    ["aorta", "Aorta.", ["Rim.", "Baço.", "Aorta. Alterado."]],
  ])("devolve o parágrafo apagado de %s à posição do template", (alterada, texto, esperado) => {
    const editor = apagar(montarConteudo(inicial), texto);
    const novo = escolher(inicial, alterada, "alterado");

    expect(textos(substituir(editor, inicial, novo, alterada)).slice(2, 5)).toEqual(esperado);
  });

  it("devolve a linha apagada da opinião à posição do template", () => {
    const laudo = ["rim", "baco", "aorta"].reduce((l, e) => escolher(l, e, "alterado"), inicial);
    const editor = apagar(montarConteudo(laudo), "Opinião do baço.");

    expect(textos(substituir(editor, laudo, laudo, "baco")).slice(-3)).toEqual([
      "Opinião do rim.",
      "Opinião do baço.",
      "Opinião da aorta.",
    ]);
  });

  it("devolve o parágrafo à sua seção mesmo com todos os outros apagados", () => {
    const semParagrafos = apagar(montarConteudo(inicial), "Rim.", "Baço.", "Aorta.");
    const novo = escolher(inicial, "baco", "alterado");

    expect(textos(substituir(semParagrafos, inicial, novo, "baco"))).toEqual([
      "Exame",
      "ANÁLISE:",
      "Baço. Alterado.",
      "OPINIÃO:",
      "Opinião do baço.",
    ]);
    const semTitulo = apagar(semParagrafos, "ANÁLISE:");
    expect(textos(substituir(semTitulo, inicial, novo, "baco"))).toEqual([
      "Exame",
      "Baço. Alterado.",
      "OPINIÃO:",
      "Opinião do baço.",
    ]);
  });

  it("escreve no fim, na ordem das seções, quando o laudo inteiro foi apagado", () => {
    const novo = escolher(inicial, "baco", "alterado");

    const resultado = substituir([{ insert: "\n" }], inicial, novo, "baco");
    expect(resultado.map((op) => op.insert).join("")).toBe(
      "\nBaço. Alterado.\nOpinião do baço.\n",
    );
  });

  it("substitui todas as linhas de um trecho com várias linhas", () => {
    const laudo = criarLaudo(
      template([estrutura("rim", "Achados:\nCisto."), estrutura("baco", "Baço.")]),
    );
    const novo = escolher(laudo, "rim", "alterado");

    expect(textos(substituir(montarConteudo(laudo), laudo, novo, "rim")).slice(2, 5)).toEqual([
      "Achados:",
      "Cisto. Alterado.",
      "Baço.",
    ]);
  });
});

describe("achados no editor", () => {
  const PADRAO = "Estudo ultrassonográfico sem alterações significativas.";
  const inicial = criarLaudo(carregarTemplateReal());

  const comItens = (laudo: Laudo, campo: string, placeholders: Placeholders[]) =>
    aplicarEntrada(laudo, {
      tipo_exame: "abdome_total",
      estrutura_anatomica: "figado",
      campo,
      placeholders,
    });

  function atualizar(editor: Op[], anterior: Laudo, novo: Laudo): Op[] {
    const { mudanca } = substituirTrechos(editor, anterior, novo, "figado");
    return new Delta(editor).compose(new Delta(mudanca)).ops;
  }

  const textosDe = (ops: Op[], trecho: string) =>
    linhas(ops).filter((l) => l.trecho === trecho).map((l) => l.texto);

  it("acompanha adicionar, alterar e remover, com a opinião no singular e no plural", () => {
    const passos: [Placeholders[], string][] = [
      [[{}], "Cisto hepático simples."],
      [[{ segmento: "VI" }], "Cisto hepático simples."],
      [[{ segmento: "VI" }, {}], "Cistos hepáticos simples."],
      [[{ segmento: "VI", dimensao: "1,5" }, {}], "Cistos hepáticos simples."],
      [[{ segmento: "VI", dimensao: "1,5" }], "Cisto hepático simples."],
      [[], PADRAO],
    ];
    let laudo = inicial;
    let editor = montarConteudo(laudo);
    for (const [itens, opiniao] of passos) {
      const novo = comItens(laudo, "cistos", itens);
      editor = atualizar(editor, laudo, novo);
      laudo = novo;

      expect(editor).toEqual(new Delta(montarConteudo(novo)).ops);
      // Parênquima, introdução e uma linha por item.
      expect(textosDe(editor, "analise:figado")).toHaveLength(
        itens.length === 0 ? 1 : 2 + itens.length,
      );
      const trecho = itens.length === 0 ? "opiniao_padrao" : "opiniao:figado";
      expect(textosDe(editor, trecho)).toEqual([opiniao]);
    }
    expect(editor).toEqual(new Delta(montarConteudo(inicial)).ops);
  });

  it("mantém os outros achados da estrutura, na ordem do template", () => {
    const comCisto = comItens(inicial, "cistos", [{ segmento: "II" }]);
    const comOsDois = comItens(comCisto, "hemangiomas", [{ segmento: "V" }]);
    const editor = atualizar(montarConteudo(comCisto), comCisto, comOsDois);

    expect(textosDe(editor, "analise:figado").slice(1)).toEqual([
      "Hemangiomas:",
      expect.stringContaining("segmento V "),
      "Cistos:",
      expect.stringContaining("segmento II "),
    ]);
  });

  it("preserva a edição manual de outra estrutura", () => {
    const editado = "Pâncreas editado à mão.";
    const original = inicial.textos.pancreas.analise;
    let editor = montarConteudo(inicial).map((op) =>
      op.insert === original ? { insert: editado } : op,
    );
    const comCisto = comItens(inicial, "cistos", [{}]);
    editor = atualizar(editor, inicial, comCisto);
    expect(textosDe(editor, "analise:pancreas")).toEqual([editado]);
    editor = atualizar(editor, comCisto, comItens(comCisto, "cistos", []));
    expect(textosDe(editor, "analise:pancreas")).toEqual([editado]);
  });
});

describe("trechos editados à mão", () => {
  const ops = montarConteudo(
    criarLaudo(template([estrutura("rim", "Rim."), estrutura("baco", "Baço.")])),
  );

  it("aponta só o trecho digitado, formatado ou apagado", () => {
    const inicioDoBaco = "Exame\nANÁLISE:\nRim.\n".length;
    const editar = (mudanca: Delta) => new Delta(ops).compose(mudanca).ops;

    const digitado = editar(new Delta().retain(inicioDoBaco).insert("X"));
    expect(trechosAlterados(ops, digitado)).toEqual(["analise:baco"]);

    const formatado = editar(new Delta().retain(inicioDoBaco).retain(4, { bold: true }));
    expect(trechosAlterados(ops, formatado)).toEqual(["analise:baco"]);

    const apagado = editar(new Delta().retain(inicioDoBaco).delete("Baço.\n".length));
    expect(trechosAlterados(ops, apagado)).toEqual(["analise:baco"]);
    expect(trechosPresentes(apagado)).toEqual(new Set(["analise:rim", "opiniao_padrao"]));
  });

  it("ignora edição fora dos trechos", () => {
    const editado = new Delta(ops).compose(new Delta().insert("X")).ops;
    expect(trechosAlterados(ops, editado)).toEqual([]);
  });
});
