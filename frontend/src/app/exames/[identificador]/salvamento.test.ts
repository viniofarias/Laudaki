import { afterEach, describe, expect, it, vi } from "vitest";
import { carregarTemplateReal } from "../../../motor/dadosDeTeste";
import { aplicarEntrada, criarLaudo, type Laudo } from "../../../motor/motor";
import type { EntradaMotor } from "../../../motor/tipos";
import {
  formatarDataHora,
  hojeLocal,
  montarPreenchimento,
  restaurarLaudo,
  validarInformacoes,
  type Preenchimento,
} from "./salvamento";

describe("validarInformacoes", () => {
  const VALIDAS = {
    nomePaciente: "Paciente Fictício",
    dataNascimento: "1980-02-29",
    dataExame: "2026-01-15",
  };

  it("aceita os três campos preenchidos, inclusive nascimento no dia do exame", () => {
    expect(validarInformacoes(VALIDAS)).toEqual({});
    expect(validarInformacoes({ ...VALIDAS, dataNascimento: VALIDAS.dataExame })).toEqual({});
  });

  it("exige os três campos", () => {
    const vazias = { nomePaciente: "   ", dataNascimento: "", dataExame: "" };
    expect(Object.keys(validarInformacoes(vazias))).toEqual([
      "nomePaciente",
      "dataNascimento",
      "dataExame",
    ]);
  });

  it("recusa nascimento posterior ao exame", () => {
    const erros = validarInformacoes({ ...VALIDAS, dataNascimento: "2026-01-16" });
    expect(Object.keys(erros)).toEqual(["dataNascimento"]);
  });

  it("limita o nome a 200 caracteres, sem contar os espaços das pontas", () => {
    expect(validarInformacoes({ ...VALIDAS, nomePaciente: ` ${"a".repeat(200)} ` })).toEqual({});
    const erros = validarInformacoes({ ...VALIDAS, nomePaciente: "a".repeat(201) });
    expect(Object.keys(erros)).toEqual(["nomePaciente"]);
  });
});

describe("datas no fuso local", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("usa o dia do fuso local, e não o de UTC", () => {
    vi.stubEnv("TZ", "America/Sao_Paulo");
    // 23h30 de 5 de março em São Paulo.
    expect(hojeLocal(new Date("2026-03-06T02:30:00Z"))).toBe("2026-03-05");
  });

  it("mostra a data e a hora do salvamento no fuso local", () => {
    vi.stubEnv("TZ", "America/Sao_Paulo");
    expect(formatarDataHora(new Date("2026-03-06T02:05:00Z"))).toBe("05/03/2026 às 23:05");
  });
});

describe("montarPreenchimento", () => {
  const template = carregarTemplateReal();

  const aplicar = (entradas: Omit<EntradaMotor, "tipo_exame">[]): Laudo =>
    entradas.reduce(
      (laudo, entrada) => aplicarEntrada(laudo, { tipo_exame: template.identificador, ...entrada }),
      criarLaudo(template),
    );

  // O que a reabertura do laudo fará: reaplicar as escolhas salvas sobre o template.
  function reconstruir(laudo: Laudo): Laudo {
    const salvo: ReturnType<typeof montarPreenchimento> = JSON.parse(
      JSON.stringify(montarPreenchimento(laudo)),
    );
    return aplicar(
      Object.entries(salvo).flatMap(([estrutura_anatomica, campos]) =>
        Object.entries(campos).map(([campo, { opcoes, placeholders }]) => ({
          estrutura_anatomica,
          campo,
          opcoes,
          placeholders: [...placeholders],
        })),
      ),
    );
  }

  const esteatose = (graduacao: string) => ({
    estrutura_anatomica: "figado",
    campo: "parenquima_hepatico",
    opcoes: {
      identificador: "esteatose",
      campos_filhos: [
        { identificador: "dimensoes_aumentadas_esteatose", opcoes: { identificador: "true" } },
        { identificador: "graduacao_esteatose", opcoes: { identificador: graduacao } },
      ],
    },
  });

  const hemangiomas: Omit<EntradaMotor, "tipo_exame"> = {
    estrutura_anatomica: "figado",
    campo: "hemangiomas",
    placeholders: [{ dimensao: "6,0", segmento: "VI" }, { dimensao: "3,0" }],
  };

  it("fica vazio enquanto nada foi alterado", () => {
    expect(montarPreenchimento(criarLaudo(template))).toEqual({});
  });

  it("guarda só os campos alterados, por estrutura e campo", () => {
    expect(montarPreenchimento(aplicar([hemangiomas]))).toEqual({
      figado: { hemangiomas: { placeholders: hemangiomas.placeholders } },
    });
  });

  it("guarda a escolha vigente de um campo filho alterado", () => {
    const laudo = aplicar([esteatose("grau_i"), esteatose("grau_ii")]);

    expect(montarPreenchimento(laudo)).toEqual({
      figado: { parenquima_hepatico: { opcoes: esteatose("grau_ii").opcoes, placeholders: [] } },
    });
    expect(reconstruir(laudo).textos).toEqual(laudo.textos);
  });

  it("descarta o campo que voltou à opção padrão", () => {
    const padrao = criarLaudo(template).preenchimento.figado.parenquima_hepatico.opcoes;
    const laudo = aplicar([
      esteatose("grau_i"),
      { estrutura_anatomica: "figado", campo: "parenquima_hepatico", opcoes: padrao },
    ]);

    expect(montarPreenchimento(laudo)).toEqual({});
  });

  it("reaplicado ao motor, reproduz os mesmos textos, com as marcações não preenchidas", () => {
    const laudo = aplicar([
      esteatose("grau_i"),
      hemangiomas,
      {
        estrutura_anatomica: "vias_biliares",
        campo: "condicoes",
        opcoes: { identificador: "dilatado" },
        placeholders: [{ tipo: ["intra-hepáticas", "extra-hepáticas"] }],
      },
    ]);

    expect(laudo.textos.vias_biliares.analise).toContain("{graduacao}");
    expect(reconstruir(laudo).textos).toEqual(laudo.textos);
  });
});

describe("restaurarLaudo", () => {
  const template = carregarTemplateReal();
  // Chaves fora da ordem em que o formulário as escreve: o jsonb não preserva a ordem.
  const PREENCHIMENTO: Preenchimento = {
    vias_biliares: {
      condicoes: {
        placeholders: [{ tipo: ["intra-hepáticas"] }],
        opcoes: { identificador: "dilatado" },
      },
    },
    figado: {
      hemangiomas: { placeholders: [{ segmento: "VI", dimensao: "6,0" }, { dimensao: "3,0" }] },
      parenquima_hepatico: {
        placeholders: [],
        opcoes: {
          campos_filhos: [
            { opcoes: { identificador: "grau_ii" }, identificador: "graduacao_esteatose" },
            { opcoes: { identificador: "true" }, identificador: "dimensoes_aumentadas_esteatose" },
          ],
          identificador: "esteatose",
        },
      },
    },
  };

  it("restaura campos filhos, achados e marcações, e não muda o preenchimento", () => {
    const laudo = restaurarLaudo(template, 3, { versaoTemplate: 3, preenchimento: PREENCHIMENTO });

    expect(laudo).not.toBeNull();
    if (!laudo) return;
    expect(montarPreenchimento(laudo)).toEqual(PREENCHIMENTO);
    expect(laudo.textos.figado.analise.split("\n")).toHaveLength(4);
    expect(laudo.textos.figado.analise).toContain("{segmento}");
    expect(laudo.textos.vias_biliares.analise).toContain("{graduacao}");
    // O que não foi salvo fica na opção padrão.
    expect(laudo.preenchimento.pancreas).toEqual(criarLaudo(template).preenchimento.pancreas);
  });

  it("não restaura laudo de outra versão do template", () => {
    const salvo = { versaoTemplate: 2, preenchimento: PREENCHIMENTO };
    expect(restaurarLaudo(template, 3, salvo)).toBeNull();
  });

  it.each([
    ["estrutura", { inexistente: { condicoes: { placeholders: [] } } }],
    ["campo", { figado: { inexistente: { placeholders: [] } } }],
    [
      "opção",
      { veia_porta: { condicoes: { opcoes: { identificador: "inexistente" }, placeholders: [] } } },
    ],
    ["placeholder", { figado: { cistos: { placeholders: [{ inexistente: "1" }] } } }],
  ] satisfies [string, Preenchimento][])("não restaura preenchimento inaplicável: %s", (_caso, preenchimento) => {
    expect(restaurarLaudo(template, 3, { versaoTemplate: 3, preenchimento })).toBeNull();
  });
});
