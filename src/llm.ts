// O Claude entra em dois pontos onde regra fixa falha:
// 1) agrupar anúncios com títulos bagunçados no mesmo produto e descartar o que não é figure;
// 2) confirmar se o anúncio de outro vendedor é exatamente o mesmo produto (mesma versão/tamanho).

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { config } from "./config.js";
import type { Anuncio } from "./types.js";

let cliente: Anthropic | null = null;
function claude(): Anthropic {
  cliente ??= new Anthropic();
  return cliente;
}

const SISTEMA = `Você é um especialista em action figures e colecionáveis (Bandai S.H.Figuarts, Banpresto, Figma, Funko, Hot Toys, Good Smile, Megahouse, Mafex, NECA, McFarlane, garage kits/GK etc.) e ajuda um revendedor brasileiro a garimpar compras baratas na Shopee e no AliExpress.

Regras:
- "Action figure" aqui inclui figures articuladas, estátuas, PVC prontas, Funko Pop e nendoroids. NÃO inclui chaveiro, pingente, camiseta, pôster, adesivo, caneca, cosplay, blind box genérica, peças/acessórios avulsos ou kits de lote misturado.
- Dois anúncios são o MESMO produto só se forem o mesmo personagem, a mesma linha/fabricante, a mesma versão/edição (ex.: "Modo Sábio" ≠ "Modo Kurama", "Ver. 2.0" ≠ original) e o mesmo tamanho/escala aproximado. Na dúvida, separe.
- Risco de pirataria (bootleg/KO): "alto" quando o título cita marca oficial cara (Figuarts, Figma, Hot Toys, Good Smile) mas o preço está muito abaixo do normal, ou quando há sinais como "sem caixa", "versão chinesa", "GK" sem licença; "medio" quando não dá para saber; "baixo" quando o produto é genérico/sem marca vendido como tal ou o preço é coerente com o original.
- Responda em português do Brasil.`;

const comFallback = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default" as const,
};

function linha(a: Anuncio): string {
  return JSON.stringify({
    chave: a.chave,
    titulo: a.titulo,
    preco: a.preco,
    loja: a.fonte,
    nota: a.nota,
    vendas: a.vendas,
  });
}

function emLotes<T>(itens: T[], tamanho: number): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho));
  return lotes;
}

async function perguntar<T>(schema: z.ZodType<T>, prompt: string): Promise<T> {
  const resp = await claude().beta.messages.parse({
    model: config.modelo,
    max_tokens: 16000,
    system: SISTEMA,
    messages: [{ role: "user", content: prompt }],
    output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
    ...comFallback,
  });
  if (resp.stop_reason === "refusal") {
    throw new Error(`Claude recusou a análise (${resp.stop_details?.category ?? "sem categoria"})`);
  }
  if (resp.stop_reason === "max_tokens") throw new Error("Resposta do Claude cortada por max_tokens");
  if (!resp.parsed_output) throw new Error("Claude não devolveu JSON válido");
  return resp.parsed_output;
}

// ---------- 1) Agrupar anúncios em produtos ----------

const GrupoSchema = z.object({
  produtos: z.array(
    z.object({
      id: z.string().describe("slug estável do produto, ex.: naruto-sabio-figuarts. Reutilize o id de um produto conhecido quando for o mesmo."),
      nome: z.string().describe("nome canônico curto: personagem + versão + linha/fabricante"),
      personagem: z.string(),
      fabricante: z.string().describe("marca/linha, ou 'Genérico' se não houver"),
      busca: z.string().describe("termo curto para achar o mesmo produto em outros vendedores"),
      risco_pirataria: z.enum(["baixo", "medio", "alto"]),
      motivo_risco: z.string().describe("uma frase curta"),
      anuncios: z.array(z.string()).describe("chaves dos anúncios que são este produto"),
    }),
  ),
  descartados: z.array(z.string()).describe("chaves que não são action figure do tema"),
});
export type Agrupamento = z.infer<typeof GrupoSchema>;

export async function agruparAnuncios(
  tema: string,
  anuncios: Anuncio[],
  conhecidos: { id: string; nome: string }[],
): Promise<Agrupamento> {
  const final: Agrupamento = { produtos: [], descartados: [] };
  const porId = new Map<string, Agrupamento["produtos"][number]>();
  const validas = new Set(anuncios.map((a) => a.chave));

  for (const lote of emLotes(anuncios, 80)) {
    const jaVistos = [...conhecidos, ...[...porId.values()].map((p) => ({ id: p.id, nome: p.nome }))];
    const r = await perguntar(
      GrupoSchema,
      `Tema do garimpo: "${tema}".

Produtos já conhecidos (reutilize o id quando um anúncio for um deles):
${jaVistos.length ? jaVistos.map((p) => `- ${p.id}: ${p.nome}`).join("\n") : "(nenhum)"}

Anúncios (um JSON por linha):
${lote.map(linha).join("\n")}

Agrupe os anúncios que são action figures do tema "${tema}" por produto e liste em "descartados" as chaves que não são. Toda chave deve aparecer exatamente uma vez.`,
    );
    for (const p of r.produtos) {
      const chaves = p.anuncios.filter((c) => validas.has(c));
      if (!chaves.length) continue;
      const atual = porId.get(p.id);
      if (atual) atual.anuncios.push(...chaves);
      else porId.set(p.id, { ...p, anuncios: chaves });
    }
    final.descartados.push(...r.descartados.filter((c) => validas.has(c)));
  }
  final.produtos = [...porId.values()];
  return final;
}

// ---------- 2) Confirmar o mesmo produto em outros vendedores ----------

const ConfirmacaoSchema = z.object({
  resultados: z.array(
    z.object({
      produto_id: z.string(),
      iguais: z.array(z.string()).describe("chaves dos candidatos que são exatamente este produto"),
    }),
  ),
});

export interface PedidoComparacao {
  produto: { id: string; nome: string; fabricante: string; referencia: string };
  candidatos: Anuncio[];
}

/** Devolve, para cada produto, o conjunto de chaves confirmadas como o mesmo item. */
export async function confirmarMesmoProduto(pedidos: PedidoComparacao[]): Promise<Map<string, Set<string>>> {
  const saida = new Map<string, Set<string>>();
  const pendentes = pedidos.filter((p) => p.candidatos.length > 0);

  // Lotes de ~100 candidatos somados, para caber folgado numa chamada.
  const lotes: PedidoComparacao[][] = [];
  let atual: PedidoComparacao[] = [];
  let soma = 0;
  for (const p of pendentes) {
    if (soma + p.candidatos.length > 100 && atual.length) {
      lotes.push(atual);
      atual = [];
      soma = 0;
    }
    atual.push(p);
    soma += p.candidatos.length;
  }
  if (atual.length) lotes.push(atual);

  for (const lote of lotes) {
    const r = await perguntar(
      ConfirmacaoSchema,
      lote
        .map(
          (p) => `### Produto ${p.produto.id}
Nome: ${p.produto.nome} (${p.produto.fabricante})
Anúncio de referência: ${p.produto.referencia}
Candidatos de outros vendedores:
${p.candidatos.map(linha).join("\n")}`,
        )
        .join("\n\n") +
        `\n\nPara cada produto, diga quais candidatos são EXATAMENTE o mesmo item (mesma versão, mesma linha, mesmo tamanho). Inclua todos os produtos na resposta, com "iguais" vazio se nenhum servir.`,
    );
    for (const res of r.resultados) {
      const validos = new Set(lote.find((p) => p.produto.id === res.produto_id)?.candidatos.map((c) => c.chave));
      saida.set(res.produto_id, new Set(res.iguais.filter((c) => validos.has(c))));
    }
  }
  return saida;
}
