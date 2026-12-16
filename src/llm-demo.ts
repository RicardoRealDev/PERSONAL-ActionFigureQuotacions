// Substituto do Claude no modo DEMO=1: regras simples sobre os títulos falsos de sources/demo.ts.
import type { Agrupamento, PedidoComparacao } from "./llm.js";
import type { Anuncio } from "./types.js";

const SUFIXOS = /\s+(Original|Pronta entrega|Lacrado|Envio imediato)$/i;

function slug(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function agruparDemo(tema: string, anuncios: Anuncio[]): Promise<Agrupamento> {
  const r: Agrupamento = { produtos: [], descartados: [] };
  const porId = new Map<string, Agrupamento["produtos"][number]>();
  for (const a of anuncios) {
    if (/chaveiro/i.test(a.titulo)) {
      r.descartados.push(a.chave);
      continue;
    }
    const nome = a.titulo.replace(SUFIXOS, "");
    const id = slug(nome);
    const existente = porId.get(id);
    if (existente) {
      existente.anuncios.push(a.chave);
      continue;
    }
    const fabricante = nome.split(" ")[0] ?? "Genérico";
    porId.set(id, {
      id,
      nome,
      personagem: tema,
      fabricante,
      busca: nome,
      risco_pirataria: /GK|Resina/i.test(nome) ? "alto" : /Figuarts|Figma/i.test(nome) ? "medio" : "baixo",
      motivo_risco: /GK/i.test(nome) ? "Garage kit sem licença aparente" : "Preço coerente com a linha",
      anuncios: [a.chave],
    });
  }
  r.produtos = [...porId.values()];
  return r;
}

export async function confirmarDemo(pedidos: PedidoComparacao[]): Promise<Map<string, Set<string>>> {
  const out = new Map<string, Set<string>>();
  for (const p of pedidos) {
    out.set(
      p.produto.id,
      new Set(p.candidatos.filter((c) => slug(c.titulo.replace(SUFIXOS, "")) === p.produto.id).map((c) => c.chave)),
    );
  }
  return out;
}
