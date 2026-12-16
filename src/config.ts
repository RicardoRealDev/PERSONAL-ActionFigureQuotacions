// Ajustes do garimpo. Tudo aqui pode ser sobrescrito por variável de ambiente.

function num(nome: string, padrao: number): number {
  const v = process.env[nome];
  if (v === undefined || v === "") return padrao;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${nome} precisa ser número, veio "${v}"`);
  return n;
}

export const config = {
  /** Modelo do Claude usado para classificar e comparar anúncios. */
  modelo: process.env.CLAUDE_MODEL || "claude-opus-5-5",

  /** Nota mínima (0-5) para um anúncio entrar no garimpo. */
  notaMinima: num("NOTA_MINIMA", 4.6),
  /** Vendas mínimas para a nota ser confiável. */
  vendasMinimas: num("VENDAS_MINIMAS", 5),
  /** Quantos produtos (os mais bem avaliados) manter por tema. */
  produtosPorTema: num("PRODUTOS_POR_TEMA", 12),
  /** Quantas páginas de resultado buscar em cada loja por termo. */
  paginasPorBusca: num("PAGINAS_POR_BUSCA", 2),
  /** Itens por página (Shopee aceita até 50, AliExpress até 50). */
  itensPorPagina: num("ITENS_POR_PAGINA", 50),
  /** Queda mínima de preço (fração) para gerar alerta de "preço caiu". */
  quedaMinimaAlerta: num("QUEDA_MINIMA_ALERTA", 0.05),
  /** Máximo de atualizações guardadas no feed do painel. */
  maxAtualizacoes: num("MAX_ATUALIZACOES", 200),

  /** Pasta servida pelo GitHub Pages. */
  pastaDados: process.env.PASTA_DADOS || "web/public/data",
} as const;

/** Com SO_CHOICE=1, anúncios do AliExpress só entram se vierem marcados como Choice. */
export const soChoice = process.env.SO_CHOICE === "1";
