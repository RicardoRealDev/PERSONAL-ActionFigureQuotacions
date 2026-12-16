// Dados falsos para testar o fluxo inteiro sem chaves de API (DEMO=1).
// Nada daqui é publicado: o modo demo grava em .demo-data (ver store.ts).

import type { Anuncio, Fonte } from "../types.js";

const MODELOS = [
  { nome: "Figuarts {p} Modo Sábio", base: 289 },
  { nome: "Banpresto Vibration Stars {p}", base: 119 },
  { nome: "Funko Pop {p} #727", base: 99 },
  { nome: "Figma {p} Kakashi Ver.", base: 349 },
  { nome: "Estátua {p} 30cm Resina GK", base: 620 },
  { nome: "Chaveiro {p} Acrílico", base: 19 },
];

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h);
}

export async function buscarDemo(termo: string, opts: { pagina: number }): Promise<Anuncio[]> {
  if (opts.pagina > 1) return [];
  const personagem = termo.replace(/action figure|figure|figura/gi, "").trim() || "Herói";
  const p = personagem.charAt(0).toUpperCase() + personagem.slice(1);
  const out: Anuncio[] = [];
  for (const [i, m] of MODELOS.entries()) {
    for (let v = 0; v < 4; v++) {
      const fonte: Fonte = v % 2 === 0 ? "shopee" : "aliexpress";
      const h = hash(`${termo}|${i}|${v}`);
      const id = `${i}${v}${h % 100000}`;
      out.push({
        chave: `demo:${fonte}-${id}`,
        fonte,
        id,
        titulo: `${m.nome.replace("{p}", p)} ${["Original", "Pronta entrega", "Lacrado", "Envio imediato"][v]}`,
        preco: Math.round(m.base * (0.8 + (h % 40) / 100)) + 0.9,
        nota: 4.4 + (h % 6) / 10,
        vendas: 5 + (h % 500),
        loja: `Loja ${fonte} ${v + 1}`,
        url: `https://example.com/${fonte}/${id}`,
        imagem: "",
        internacional: fonte === "aliexpress",
        choice: fonte === "aliexpress" ? h % 3 !== 0 : null,
      });
    }
  }
  return out;
}
