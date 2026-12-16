import type { Oferta, Produto, Risco } from "../../src/types.ts";

export type Ordem = "preco" | "economia" | "nota" | "vendas" | "recentes";
export type Origem = "todas" | "nacional" | "internacional";

export interface Filtros {
  tema: string; // "" = todos
  busca: string;
  shopee: boolean;
  aliexpress: boolean;
  soChoice: boolean;
  origem: Origem;
  precoMin: string;
  precoMax: string;
  notaMin: number;
  vendasMin: number;
  riscos: Record<Risco, boolean>;
  economiaMin: number; // % abaixo da mediana
  minVendedores: number;
  soNovos: boolean;
  ordem: Ordem;
}

export const FILTROS_PADRAO: Filtros = {
  tema: "",
  busca: "",
  shopee: true,
  aliexpress: true,
  soChoice: false,
  origem: "todas",
  precoMin: "",
  precoMax: "",
  notaMin: 0,
  vendasMin: 0,
  riscos: { baixo: true, medio: true, alto: true },
  economiaMin: 0,
  minVendedores: 1,
  soNovos: false,
  ordem: "economia",
};

export interface ProdutoVisivel {
  produto: Produto;
  tema: string;
  temaNome: string;
  ofertas: Oferta[]; // só as que passaram nos filtros, da mais barata para a mais cara
  melhor: Oferta;
  mediana: number;
  economia: number; // R$ abaixo da mediana de todas as ofertas do produto
  economiaPct: number;
  novo: boolean;
}

const SETE_DIAS = 7 * 864e5;

function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  if (!v.length) return 0;
  const meio = Math.floor(v.length / 2);
  return v.length % 2 ? v[meio]! : (v[meio - 1]! + v[meio]!) / 2;
}

function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function ofertaPassa(o: Oferta, f: Filtros): boolean {
  if (o.fonte === "shopee" && !f.shopee) return false;
  if (o.fonte === "aliexpress" && !f.aliexpress) return false;
  if (f.soChoice && o.choice !== true) return false;
  if (f.origem === "nacional" && o.internacional) return false;
  if (f.origem === "internacional" && !o.internacional) return false;
  const min = parseFloat(f.precoMin.replace(",", "."));
  const max = parseFloat(f.precoMax.replace(",", "."));
  if (Number.isFinite(min) && o.preco < min) return false;
  if (Number.isFinite(max) && o.preco > max) return false;
  if (f.notaMin > 0 && (o.nota ?? 0) < f.notaMin) return false;
  if (f.vendasMin > 0 && o.vendas < f.vendasMin) return false;
  return true;
}

export function aplicarFiltros(
  temas: { slug: string; nome: string; produtos: Produto[] }[],
  f: Filtros,
  agora = Date.now(),
): ProdutoVisivel[] {
  const termo = normalizar(f.busca.trim());
  const saida: ProdutoVisivel[] = [];

  for (const t of temas) {
    if (f.tema && t.slug !== f.tema) continue;
    for (const p of t.produtos) {
      if (!f.riscos[p.riscoPirataria]) continue;
      const novo = agora - Date.parse(p.descobertoEm) < SETE_DIAS;
      if (f.soNovos && !novo) continue;
      if (termo && !normalizar(`${p.nome} ${p.personagem} ${p.fabricante}`).includes(termo)) continue;
      if (p.ofertas.length < f.minVendedores) continue;

      const ofertas = p.ofertas.filter((o) => ofertaPassa(o, f)).sort((a, b) => a.preco - b.preco);
      const melhor = ofertas[0];
      if (!melhor) continue;

      const med = mediana(p.ofertas.map((o) => o.preco));
      const economia = Math.max(0, med - melhor.preco);
      const economiaPct = med ? (economia / med) * 100 : 0;
      if (economiaPct < f.economiaMin) continue;

      saida.push({ produto: p, tema: t.slug, temaNome: t.nome, ofertas, melhor, mediana: med, economia, economiaPct, novo });
    }
  }

  const por: Record<Ordem, (a: ProdutoVisivel, b: ProdutoVisivel) => number> = {
    preco: (a, b) => a.melhor.preco - b.melhor.preco,
    economia: (a, b) => b.economiaPct - a.economiaPct || a.melhor.preco - b.melhor.preco,
    nota: (a, b) => b.produto.nota - a.produto.nota || b.produto.vendas - a.produto.vendas,
    vendas: (a, b) => b.produto.vendas - a.produto.vendas,
    recentes: (a, b) => Date.parse(b.produto.descobertoEm) - Date.parse(a.produto.descobertoEm),
  };
  return saida.sort(por[f.ordem]);
}

/** Quantos filtros estão diferentes do padrão (para o botão "Filtros (n)" no celular). */
export function filtrosAtivos(f: Filtros): number {
  let n = 0;
  if (f.busca.trim()) n++;
  if (!f.shopee || !f.aliexpress) n++;
  if (f.soChoice) n++;
  if (f.origem !== "todas") n++;
  if (f.precoMin || f.precoMax) n++;
  if (f.notaMin > 0) n++;
  if (f.vendasMin > 0) n++;
  if (!f.riscos.baixo || !f.riscos.medio || !f.riscos.alto) n++;
  if (f.economiaMin > 0) n++;
  if (f.minVendedores > 1) n++;
  if (f.soNovos) n++;
  return n;
}

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
