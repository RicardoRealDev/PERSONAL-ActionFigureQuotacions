// Verificador próprio de AliExpress Choice (experimental, desligado por padrão).
// Liga com VERIFICAR_CHOICE=1. Abre a página do produto num Chromium headless e procura
// marcadores de Choice nos dados embutidos da página.
//
// Limites conhecidos:
// - O AliExpress tem anti-bot; IPs de datacenter (como os do GitHub Actions) podem cair em captcha.
//   Nesses casos o resultado é null ("não verificado"), nunca false.
// - Os marcadores abaixo podem mudar quando o site muda. Dá para trocar sem mexer no código
//   com a variável CHOICE_REGEX (uma regex aplicada ao HTML da página).
// - Não use o menu do topo do site como sinal: o link "Choice" aparece em todas as páginas.

import type { Oferta } from "./types.js";

const MARCADORES_PADRAO = [
  /"isChoice"\s*:\s*(true|"true"|"Y")/i,
  /"choice(Item|Product|Tag)?"\s*:\s*(true|"true"|"Y")/i,
  /"(tagCode|productTag|bizTag|itemTag)"\s*:\s*"[^"]*choice[^"]*"/i,
];
const CAPTCHA = /punish|captcha|x5sec|slide to verify|baxia/i;

function marcadores(): RegExp[] {
  const extra = process.env.CHOICE_REGEX;
  return extra ? [new RegExp(extra, "i"), ...MARCADORES_PADRAO] : MARCADORES_PADRAO;
}

export const verificarChoiceAtivo = () => process.env.VERIFICAR_CHOICE === "1";

/** Verifica no máximo `limite` ofertas do AliExpress ainda sem selo conhecido. Altera as ofertas no lugar. */
export async function verificarChoice(ofertas: Oferta[], limite = 30): Promise<void> {
  const umaSemana = Date.now() - 7 * 864e5;
  const alvo = ofertas
    .filter((o) => o.fonte === "aliexpress" && o.choice === null)
    .filter((o) => !o.choiceVerificadoEm || Date.parse(o.choiceVerificadoEm) < umaSemana)
    .slice(0, limite);
  if (!alvo.length) return;

  // Import dinâmico: só exige o Playwright instalado quando o verificador está ligado.
  const { chromium } = await import("playwright");
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({
    locale: "pt-BR",
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  });
  const pagina = await contexto.newPage();
  const regras = marcadores();
  let bloqueios = 0;

  try {
    for (const o of alvo) {
      try {
        await pagina.goto(`https://pt.aliexpress.com/item/${o.id}.html`, { waitUntil: "domcontentloaded", timeout: 30000 });
        await pagina.waitForTimeout(1500 + Math.random() * 1500);
        const html = await pagina.content();
        if (CAPTCHA.test(pagina.url()) || CAPTCHA.test(html.slice(0, 20000))) {
          bloqueios++;
          console.warn(`[choice] captcha/bloqueio em ${o.id}`);
          if (bloqueios >= 3) {
            console.warn("[choice] 3 bloqueios seguidos, parando a verificação nesta rodada");
            break;
          }
          continue;
        }
        bloqueios = 0;
        o.choiceVerificadoEm = new Date().toISOString();
        // Só afirma quando acha o marcador. Sem marcador fica null: os marcadores não são
        // oficiais, então "não achei" não prova que o item não é Choice.
        if (regras.some((r) => r.test(html))) o.choice = true;
      } catch (e) {
        console.warn(`[choice] falhou em ${o.id}: ${(e as Error).message}`);
      }
    }
  } finally {
    await navegador.close();
  }
}
