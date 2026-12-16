// Uso:
//   npm run tema -- "naruto"        garimpa (ou re-garimpa) um tema
//   npm run atualizar               re-garimpa todos os temas já cadastrados
//   npm run demo -- "naruto"        testa o fluxo com dados falsos, sem chaves de API

import "./env.js";
import { garimparTema } from "./agent.js";
import { lerIndice, pasta } from "./store.js";

function limparTema(bruto: string): string {
  return bruto
    .replace(/^\s*tema\s*:/i, "")
    .replace(/[^\p{L}\p{N} \-'.&]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

async function main(): Promise<void> {
  const [comando, ...resto] = process.argv.slice(2);
  console.log(`Dados em: ${pasta}`);

  if (comando === "tema") {
    const temas = resto.join(" ").split(",").map(limparTema).filter(Boolean);
    if (!temas.length) throw new Error('Informe o tema. Ex.: npm run tema -- "naruto"');
    for (const t of temas) await garimparTema(t);
    return;
  }

  if (comando === "atualizar") {
    const indice = await lerIndice();
    if (!indice.length) {
      console.log("Nenhum tema cadastrado ainda.");
      return;
    }
    let falhas = 0;
    for (const t of indice) {
      try {
        await garimparTema(t.nome);
      } catch (e) {
        falhas++;
        console.error(`Falhou "${t.nome}": ${(e as Error).message}`);
      }
    }
    if (falhas === indice.length) throw new Error("Todos os temas falharam");
    return;
  }

  throw new Error(`Comando desconhecido: ${comando ?? "(vazio)"}. Use "tema" ou "atualizar".`);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
