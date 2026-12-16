// Busca no AliExpress pela API oficial de afiliados (AliExpress Open Platform).
// Método: aliexpress.affiliate.product.query. Assinatura: MD5(secret + params ordenados + secret), maiúsculo.
// Credenciais: ALIEXPRESS_APP_KEY, ALIEXPRESS_APP_SECRET e (opcional) ALIEXPRESS_TRACKING_ID.

import { createHash } from "node:crypto";
import type { Anuncio } from "../types.js";

const GATEWAY = "https://api-sg.aliexpress.com/sync";
const METODO = "aliexpress.affiliate.product.query";

export function aliexpressConfigurado(): boolean {
  return Boolean(process.env.ALIEXPRESS_APP_KEY && process.env.ALIEXPRESS_APP_SECRET);
}

function assinar(secret: string, params: Record<string, string>): string {
  const corpo = Object.keys(params)
    .sort()
    .map((k) => k + params[k])
    .join("");
  return createHash("md5").update(secret + corpo + secret, "utf8").digest("hex").toUpperCase();
}

type Bruto = Record<string, unknown>;

/**
 * A API oficial não documenta um campo de "Choice". Se alguma versão da resposta trouxer
 * um campo com "choice" no nome (ex.: is_choice) ou um valor "choice", usamos.
 * Caso contrário devolvemos null (desconhecido), nunca false.
 */
export function detectarChoice(p: Bruto): boolean | null {
  let achou: boolean | null = null;
  for (const [k, v] of Object.entries(p)) {
    if (/choice/i.test(k)) {
      if (v === true || v === 1 || /^(true|1|y|yes|choice)$/i.test(String(v))) return true;
      if (v === false || v === 0 || /^(false|0|n|no)$/i.test(String(v))) achou = false;
    } else if (typeof v === "string" && /^choice$/i.test(v.trim())) {
      return true;
    }
  }
  return achou;
}

function precoBRL(p: Bruto): number {
  for (const campo of ["target_app_sale_price", "target_sale_price", "app_sale_price", "sale_price"]) {
    const v = Number(String(p[campo] ?? "").replace(",", "."));
    if (Number.isFinite(v) && v > 0) return v;
  }
  return NaN;
}

function notaDe(p: Bruto): number | null {
  // evaluate_rate vem como "97.5%": taxa de avaliações positivas. Convertida para 0-5.
  const v = parseFloat(String(p.evaluate_rate ?? "").replace("%", "").replace(",", "."));
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.round((v / 20) * 100) / 100;
}

export async function buscarAliexpress(
  termo: string,
  opts: { pagina: number; porPagina: number },
): Promise<Anuncio[]> {
  const appKey = process.env.ALIEXPRESS_APP_KEY!;
  const secret = process.env.ALIEXPRESS_APP_SECRET!;

  const sistema: Record<string, string> = {
    app_key: appKey,
    format: "json",
    method: METODO,
    sign_method: "md5",
    timestamp: String(Date.now()),
    v: "2.0",
  };
  const app: Record<string, string> = {
    keywords: termo,
    page_no: String(opts.pagina),
    page_size: String(Math.min(opts.porPagina, 50)),
    sort: "LAST_VOLUME_DESC",
    ship_to_country: "BR",
    target_currency: "BRL",
    target_language: "PT",
  };
  if (process.env.ALIEXPRESS_TRACKING_ID) app.tracking_id = process.env.ALIEXPRESS_TRACKING_ID;

  const sign = assinar(secret, { ...sistema, ...app });
  const url = `${GATEWAY}?${new URLSearchParams({ ...sistema, sign })}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams(app),
  });
  if (!resp.ok) throw new Error(`AliExpress HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
  const json = (await resp.json()) as Bruto;

  if (json.error_response) {
    throw new Error(`AliExpress erro: ${JSON.stringify(json.error_response).slice(0, 300)}`);
  }
  const corpo = (json["aliexpress_affiliate_product_query_response"] as Bruto | undefined)?.resp_result as
    | Bruto
    | undefined;
  if (!corpo) throw new Error(`AliExpress: resposta inesperada ${JSON.stringify(json).slice(0, 300)}`);
  if (Number(corpo.resp_code) !== 200) {
    // 405 = nenhum produto encontrado para o termo.
    if (Number(corpo.resp_code) === 405) return [];
    throw new Error(`AliExpress resp_code ${corpo.resp_code}: ${corpo.resp_msg}`);
  }
  const lista = (((corpo.result as Bruto | undefined)?.products as Bruto | undefined)?.product ?? []) as Bruto[];

  if (process.env.DEBUG_CAMPOS && lista[0]) {
    console.log("[aliexpress] campos retornados:", Object.keys(lista[0]).sort().join(", "));
  }

  return lista
    .map((p): Anuncio => {
      const id = String(p.product_id);
      return {
        chave: `aliexpress:${id}`,
        fonte: "aliexpress",
        id,
        titulo: String(p.product_title ?? ""),
        preco: precoBRL(p),
        nota: notaDe(p),
        vendas: Number(p.lastest_volume ?? 0) || 0,
        loja: String(p.shop_name ?? p.shop_id ?? ""),
        url: String(p.product_detail_url ?? `https://pt.aliexpress.com/item/${id}.html`),
        imagem: String(p.product_main_image_url ?? ""),
        internacional: true,
        choice: detectarChoice(p),
      };
    })
    .filter((a) => Number.isFinite(a.preco) && a.titulo);
}
