import type { Op } from "quill";
import { gerarTextos, type Laudo } from "../../../motor/motor";

// Marca de bloco que diz a que trecho do laudo a linha pertence (ver quill.ts).
type Secao = "analise" | "opiniao";
export const TRECHO_OPINIAO_PADRAO = "opiniao_padrao";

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

export function montarConteudo(laudo: Laudo): Op[] {
  const { template, textos } = laudo;
  const linhasDaSecao = (secao: Secao) =>
    template.estruturas_anatomicas.flatMap(({ identificador }) =>
      linhasDoTrecho(textos[identificador][secao], trechoDe(secao, identificador)),
    );

  const opinioes = linhasDaSecao("opiniao");
  return [
    ...linha(template.nome, { header: 1, align: "center" }),
    ...linha("ANÁLISE:", { header: 2 }),
    ...linhasDaSecao("analise"),
    ...linha("OPINIÃO:", { header: 2 }),
    // Sem opinião de nenhuma estrutura, o motor devolve a opinião padrão do exame.
    ...(opinioes.length > 0
      ? opinioes
      : linhasDoTrecho(gerarTextos(laudo).opiniao, TRECHO_OPINIAO_PADRAO)),
  ];
}
