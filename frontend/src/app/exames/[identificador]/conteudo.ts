import type { Op } from "quill";
import type { Laudo } from "../../../motor/motor";
import { nomesNosTextos } from "../../../motor/placeholders";
import type { Template } from "../../../motor/tipos";

// Marca de bloco que diz a que trecho do laudo a linha pertence (ver quill.ts).
type Secao = "analise" | "opiniao";
export const TRECHO_OPINIAO_PADRAO = "opiniao_padrao";
const TITULOS: Record<Secao, string> = { analise: "ANÁLISE:", opiniao: "OPINIÃO:" };

export function trechoDe(secao: Secao, estrutura: string): string {
  return `${secao}:${estrutura}`;
}

type FormatosDeLinha = { header?: number; align?: string; trecho?: string };

// No Quill, os formatos de bloco ficam na quebra que encerra a linha.
function linha(texto: string, formatos: FormatosDeLinha): Op[] {
  return [{ insert: texto }, { insert: "\n", attributes: formatos }];
}

function linhasDoTrecho(texto: string, trecho: string): Op[] {
  if (texto === "") return [];
  return texto.split("\n").flatMap((parte) => linha(parte, { trecho }));
}

// Sem opinião de nenhuma estrutura, vale a opinião padrão do exame.
function usaOpiniaoPadrao({ textos }: Laudo): boolean {
  return Object.values(textos).every(({ opiniao }) => opiniao === "");
}

function linhasDaOpiniaoPadrao({ template }: Laudo): Op[] {
  return linhasDoTrecho(template.opiniao_padrao, TRECHO_OPINIAO_PADRAO);
}

export function montarConteudo(laudo: Laudo): Op[] {
  const { template, textos } = laudo;
  const linhasDaSecao = (secao: Secao) =>
    template.estruturas_anatomicas.flatMap(({ identificador }) =>
      linhasDoTrecho(textos[identificador][secao], trechoDe(secao, identificador)),
    );

  return [
    ...linha(template.nome, { header: 1, align: "center" }),
    ...linha(TITULOS.analise, { header: 2 }),
    ...linhasDaSecao("analise"),
    ...linha(TITULOS.opiniao, { header: 2 }),
    ...(usaOpiniaoPadrao(laudo) ? linhasDaOpiniaoPadrao(laudo) : linhasDaSecao("opiniao")),
  ];
}

interface LinhaDoEditor {
  ops: Op[];
  texto: string;
  trecho?: string;
}

function lerLinhas(ops: Op[]): LinhaDoEditor[] {
  const linhas: LinhaDoEditor[] = [];
  let atual: LinhaDoEditor = { ops: [], texto: "" };
  for (const { insert, attributes } of ops) {
    if (typeof insert !== "string") continue;
    for (const parte of insert.split(/(\n)/)) {
      if (parte === "") continue;
      atual.ops.push({ insert: parte, attributes });
      if (parte !== "\n") {
        atual.texto += parte;
        continue;
      }
      if (typeof attributes?.trecho === "string") atual.trecho = attributes.trecho;
      linhas.push(atual);
      atual = { ops: [], texto: "" };
    }
  }
  return linhas;
}

export interface Pendencia {
  local: string;
  marcacoes: string[];
}

// Marcações `{nome}` ainda no texto, agrupadas por estrutura, na ordem do laudo.
export function marcacoesPendentes(ops: Op[], template: Template): Pendencia[] {
  const textos = new Map<string, string[]>();
  for (const { texto, trecho } of lerLinhas(ops)) {
    const estrutura = trecho?.split(":")[1];
    const local =
      template.estruturas_anatomicas.find((e) => e.identificador === estrutura)?.nome ??
      "Outros trechos";
    textos.set(local, [...(textos.get(local) ?? []), texto]);
  }
  return [...textos].flatMap(([local, linhas]) => {
    const marcacoes = [...nomesNosTextos(linhas)].map((nome) => `{${nome}}`);
    return marcacoes.length > 0 ? [{ local, marcacoes }] : [];
  });
}

// Índice da linha em que um trecho ausente do editor deve entrar.
function posicaoDoAusente(
  linhas: LinhaDoEditor[],
  secao: Secao,
  estrutura: string,
  ordem: string[],
): number {
  const indice = ordem.indexOf(estrutura);
  for (const anterior of ordem.slice(0, indice).reverse()) {
    const ultima = linhas.findLastIndex((l) => l.trecho === trechoDe(secao, anterior));
    if (ultima >= 0) return ultima + 1;
  }
  for (const seguinte of ordem.slice(indice + 1)) {
    const primeira = linhas.findIndex((l) => l.trecho === trechoDe(secao, seguinte));
    if (primeira >= 0) return primeira;
  }
  return posicaoNaSecaoVazia(linhas, secao);
}

function posicaoNaSecaoVazia(linhas: LinhaDoEditor[], secao: Secao): number {
  if (secao === "opiniao") {
    const padrao = linhas.findIndex((l) => l.trecho === TRECHO_OPINIAO_PADRAO);
    if (padrao >= 0) return padrao;
  }
  const titulo = linhas.findIndex((l) => !l.trecho && l.texto.trim() === TITULOS[secao]);
  if (titulo >= 0) return titulo + 1;
  // O usuário apagou o título: a Análise termina onde a Opinião começa.
  const inicioDaOpiniao =
    secao === "analise"
      ? linhas.findIndex(
          (l) => l.trecho?.startsWith("opiniao") || l.texto.trim() === TITULOS.opiniao,
        )
      : -1;
  return inicioDaOpiniao >= 0 ? inicioDaOpiniao : linhas.length;
}

export interface Substituicao {
  // Operações para `updateContents`, relativas ao conteúdo atual do editor.
  mudanca: Op[];
  trechos: string[];
}

// Troca só os trechos da estrutura editada; as demais linhas são puladas, não reescritas.
export function substituirTrechos(
  atual: Op[],
  anterior: Laudo,
  novo: Laudo,
  estrutura: string,
): Substituicao {
  const linhas = lerLinhas(atual);
  const ordem = novo.template.estruturas_anatomicas.map((e) => e.identificador);
  const trechos: string[] = [];
  const insercoes = new Map<number, Op[]>();

  const trocar = (trecho: string, conteudo: Op[], posicaoSeAusente: () => number) => {
    trechos.push(trecho);
    if (conteudo.length === 0) return;
    const existente = linhas.findIndex((l) => l.trecho === trecho);
    const posicao = existente >= 0 ? existente : posicaoSeAusente();
    insercoes.set(posicao, [...(insercoes.get(posicao) ?? []), ...conteudo]);
  };

  for (const secao of ["analise", "opiniao"] as const) {
    const trecho = trechoDe(secao, estrutura);
    trocar(trecho, linhasDoTrecho(novo.textos[estrutura][secao], trecho), () =>
      posicaoDoAusente(linhas, secao, estrutura, ordem),
    );
  }
  // Sem transição, a opinião padrão não é tocada: pode ter edições manuais.
  if (usaOpiniaoPadrao(anterior) !== usaOpiniaoPadrao(novo)) {
    trocar(
      TRECHO_OPINIAO_PADRAO,
      usaOpiniaoPadrao(novo) ? linhasDaOpiniaoPadrao(novo) : [],
      () => {
        const opiniaoQueSai = linhas.findIndex((l) => l.trecho === trechoDe("opiniao", estrutura));
        return opiniaoQueSai >= 0 ? opiniaoQueSai : posicaoNaSecaoVazia(linhas, "opiniao");
      },
    );
  }

  const mudanca: Op[] = [];
  linhas.forEach(({ ops, trecho }, i) => {
    mudanca.push(...(insercoes.get(i) ?? []));
    const tamanho = ops.reduce((total, op) => total + String(op.insert).length, 0);
    const sai = trecho !== undefined && trechos.includes(trecho);
    mudanca.push(sai ? { delete: tamanho } : { retain: tamanho });
  });
  mudanca.push(...(insercoes.get(linhas.length) ?? []));
  return { mudanca, trechos };
}

function conteudoPorTrecho(ops: Op[]): Map<string, string> {
  const conteudo = new Map<string, string>();
  for (const { ops: daLinha, trecho } of lerLinhas(ops)) {
    if (trecho) conteudo.set(trecho, (conteudo.get(trecho) ?? "") + JSON.stringify(daLinha));
  }
  return conteudo;
}

export function trechosPresentes(ops: Op[]): Set<string> {
  return new Set(conteudoPorTrecho(ops).keys());
}

export function trechosAlterados(antes: Op[], depois: Op[]): string[] {
  const conteudoAntes = conteudoPorTrecho(antes);
  const conteudoDepois = conteudoPorTrecho(depois);
  return [...new Set([...conteudoAntes.keys(), ...conteudoDepois.keys()])].filter(
    (trecho) => conteudoAntes.get(trecho) !== conteudoDepois.get(trecho),
  );
}
