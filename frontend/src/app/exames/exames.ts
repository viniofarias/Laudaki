export type EstruturaAnatomica = {
  identificador: string;
  nome: string;
};

export type Exame = {
  identificador: string;
  nome: string;
  descricao: string;
  estruturas: EstruturaAnatomica[];
};

// ---------------------------------------------------------------------------
// DADOS TEMPORÁRIOS: substituem o endpoint de exames enquanto a API não existe.
// Têm o mesmo formato que a API devolverá. Quando ela existir, só
// `listarExames` muda; o restante da tela não depende de onde os dados vêm.
// ---------------------------------------------------------------------------
const EXAMES_TEMPORARIOS: Exame[] = [
  {
    identificador: "abdome_total",
    nome: "Ultrassonografia de Abdome Total",
    descricao: "Avaliação completa dos órgãos abdominais.",
    estruturas: [
      { identificador: "figado", nome: "Fígado" },
      { identificador: "veia_porta", nome: "Veia Porta" },
      { identificador: "vias_biliares", nome: "Vias Biliares" },
      { identificador: "vesicula_biliar", nome: "Vesícula Biliar" },
      { identificador: "pancreas", nome: "Pâncreas" },
      { identificador: "baco", nome: "Baço" },
      { identificador: "rim_direito", nome: "Rim Direito" },
      { identificador: "rim_esquerdo", nome: "Rim Esquerdo" },
      { identificador: "aorta", nome: "Aorta" },
      { identificador: "linfonodos", nome: "Linfonodos" },
      { identificador: "ascite", nome: "Ascite" },
      { identificador: "bexiga", nome: "Bexiga" },
      { identificador: "alca_intestinal", nome: "Alça Intestinal" },
    ],
  },
];

export async function listarExames(): Promise<Exame[]> {
  return EXAMES_TEMPORARIOS;
}

export function dividirEstruturas(
  estruturas: EstruturaAnatomica[],
  limite: number,
): { visiveis: EstruturaAnatomica[]; ocultas: EstruturaAnatomica[] } {
  return { visiveis: estruturas.slice(0, limite), ocultas: estruturas.slice(limite) };
}

const MARCAS_DIACRITICAS = /[\u0300-\u036f]/g;

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(MARCAS_DIACRITICAS, "").toLowerCase().trim();
}

export function filtrarExames(exames: Exame[], busca: string): Exame[] {
  const termo = normalizar(busca);
  if (termo === "") return exames;
  return exames.filter((exame) => normalizar(exame.nome).includes(termo));
}
