export type Fonte = "shopee" | "aliexpress" | "demo";

/** Um anúncio normalizado, venha de onde vier. */
export interface Anuncio {
  /** Chave única: "<fonte>:<id>" */
  chave: string;
  fonte: Fonte;
  id: string;
  titulo: string;
  /** Preço em BRL (sem frete e sem impostos de importação). */
  preco: number;
  /** Nota de 0 a 5. No AliExpress é a taxa de avaliações positivas convertida (97% -> 4,85). */
  nota: number | null;
  vendas: number;
  loja: string;
  url: string;
  imagem: string;
  internacional: boolean;
  /**
   * Item do AliExpress Choice (frete grátis/entrega mais rápida).
   * null = a API não informou. A API oficial de afiliados não documenta esse campo,
   * então ele só é preenchido quando a resposta trouxer algum indicador de Choice.
   */
  choice: boolean | null;
}

export type Risco = "baixo" | "medio" | "alto";

export interface Oferta extends Anuncio {
  vistoEm: string;
  /** Última vez que o verificador próprio de Choice abriu a página (só com VERIFICAR_CHOICE=1). */
  choiceVerificadoEm?: string;
}

export interface Produto {
  id: string;
  nome: string;
  personagem: string;
  fabricante: string;
  /** Termo usado para procurar outros vendedores do mesmo produto. */
  busca: string;
  riscoPirataria: Risco;
  motivoRisco: string;
  /** Nota média ponderada por vendas, de 0 a 5. */
  nota: number;
  vendas: number;
  imagem: string;
  /** Ofertas confirmadas como o mesmo produto, da mais barata para a mais cara. */
  ofertas: Oferta[];
  /** Decisões já tomadas pelo Claude: chave do anúncio -> é o mesmo produto? Evita pagar a mesma análise duas vezes. */
  comparados: Record<string, boolean>;
  descobertoEm: string;
  atualizadoEm: string;
}

export interface Tema {
  slug: string;
  nome: string;
  criadoEm: string;
  atualizadoEm: string;
  produtos: Produto[];
  /** Anúncios já classificados como não sendo figure do tema. */
  descartados: string[];
}

export type TipoAtualizacao = "novo_produto" | "preco_caiu" | "novo_tema";

export interface Atualizacao {
  quando: string;
  tipo: TipoAtualizacao;
  tema: string;
  produtoId?: string;
  texto: string;
  preco?: number;
  precoAnterior?: number;
  url?: string;
}
