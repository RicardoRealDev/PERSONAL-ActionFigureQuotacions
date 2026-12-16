// Busca na Shopee Brasil pela Open API do programa de afiliados (GraphQL, consulta productOfferV2).
// Assinatura: SHA256(appId + timestamp + payload + secret), timestamp em segundos.
// Credenciais: SHOPEE_APP_ID e SHOPEE_SECRET (liberadas em affiliate.shopee.com.br > Open API).

import { createHash } from "node:crypto";
import type { Anuncio } from "../types.js";

const ENDPOINT = "https://open-api.affiliate.shopee.com.br/graphql";

export function shopeeConfigurado(): boolean {
  return Boolean(process.env.SHOPEE_APP_ID && process.env.SHOPEE_SECRET);
}

const QUERY = `query Busca($keyword: String, $page: Int, $limit: Int, $sortType: Int) {
  productOfferV2(keyword: $keyword, page: $page, limit: $limit, sortType: $sortType) {
    nodes {
      itemId
      shopId
      productName
      priceMin
      priceMax
      ratingStar
      sales
      shopName
      productLink
      imageUrl
    }
    pageInfo { page limit hasNextPage }
  }
}`;

interface NoShopee {
  itemId: number | string;
  shopId: number | string;
  productName: string;
  priceMin: string;
  priceMax: string;
  ratingStar: string;
  sales: number;
  shopName: string;
  productLink: string;
  imageUrl: string;
}

export async function buscarShopee(
  termo: string,
  opts: { pagina: number; porPagina: number },
): Promise<Anuncio[]> {
  const appId = process.env.SHOPEE_APP_ID!;
  const secret = process.env.SHOPEE_SECRET!;

  // sortType 2 = mais vendidos primeiro.
  const payload = JSON.stringify({
    query: QUERY,
    variables: { keyword: termo, page: opts.pagina, limit: Math.min(opts.porPagina, 50), sortType: 2 },
  });
  const ts = Math.floor(Date.now() / 1000);
  const assinatura = createHash("sha256").update(`${appId}${ts}${payload}${secret}`, "utf8").digest("hex");

  const resp = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `SHA256 Credential=${appId}, Timestamp=${ts}, Signature=${assinatura}`,
    },
    body: payload,
  });
  if (!resp.ok) throw new Error(`Shopee HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
  const json = (await resp.json()) as {
    data?: { productOfferV2?: { nodes?: NoShopee[] } };
    errors?: unknown[];
  };
  if (json.errors?.length) throw new Error(`Shopee erro: ${JSON.stringify(json.errors).slice(0, 300)}`);

  return (json.data?.productOfferV2?.nodes ?? [])
    .map((n): Anuncio => {
      const id = `${n.shopId}.${n.itemId}`;
      const nota = parseFloat(n.ratingStar);
      return {
        chave: `shopee:${id}`,
        fonte: "shopee",
        id,
        titulo: n.productName,
        preco: parseFloat(n.priceMin),
        nota: Number.isFinite(nota) && nota > 0 ? nota : null,
        vendas: Number(n.sales) || 0,
        loja: n.shopName ?? "",
        url: n.productLink || `https://shopee.com.br/product/${n.shopId}/${n.itemId}`,
        imagem: n.imageUrl ?? "",
        // A Open API não informa se a loja é internacional.
        internacional: false,
        choice: null,
      };
    })
    .filter((a) => Number.isFinite(a.preco) && a.titulo);
}
