import { config, soChoice } from "../config.js";
import type { Anuncio } from "../types.js";
import { aliexpressConfigurado, buscarAliexpress } from "./aliexpress.js";
import { buscarDemo } from "./demo.js";
import { buscarShopee, shopeeConfigurado } from "./shopee.js";

type Busca = (termo: string, opts: { pagina: number; porPagina: number }) => Promise<Anuncio[]>;

export const modoDemo = process.env.DEMO === "1";

export function fontesAtivas(): { nome: string; buscar: Busca }[] {
  if (modoDemo) return [{ nome: "demo", buscar: buscarDemo }];
  const fontes: { nome: string; buscar: Busca }[] = [];
  if (shopeeConfigurado()) fontes.push({ nome: "shopee", buscar: buscarShopee });
  if (aliexpressConfigurado()) fontes.push({ nome: "aliexpress", buscar: buscarAliexpress });
  return fontes;
}

/** Busca o termo em todas as lojas configuradas. Uma loja com erro não derruba as outras. */
export async function buscarEmTudo(termo: string, paginas = config.paginasPorBusca): Promise<Anuncio[]> {
  const fontes = fontesAtivas();
  if (fontes.length === 0) {
    throw new Error(
      "Nenhuma loja configurada. Defina SHOPEE_APP_ID/SHOPEE_SECRET e/ou ALIEXPRESS_APP_KEY/ALIEXPRESS_APP_SECRET (ou rode com DEMO=1).",
    );
  }
  const porChave = new Map<string, Anuncio>();
  await Promise.all(
    fontes.map(async (f) => {
      for (let pagina = 1; pagina <= paginas; pagina++) {
        try {
          const itens = await f.buscar(termo, { pagina, porPagina: config.itensPorPagina });
          for (const a of itens) porChave.set(a.chave, a);
          if (itens.length < config.itensPorPagina) break;
        } catch (e) {
          console.warn(`[${f.nome}] falhou ao buscar "${termo}" (página ${pagina}): ${(e as Error).message}`);
          break;
        }
      }
    }),
  );
  let todos = [...porChave.values()];
  if (soChoice) todos = todos.filter((a) => a.fonte !== "aliexpress" || a.choice === true);
  return todos;
}

/** Nota mínima e vendas mínimas: o que separa um anúncio confiável de um aleatório. */
export function bemAvaliado(a: Anuncio): boolean {
  return a.nota !== null && a.nota >= config.notaMinima && a.vendas >= config.vendasMinimas;
}
