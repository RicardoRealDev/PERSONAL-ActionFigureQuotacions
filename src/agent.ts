// O garimpo de um tema, de ponta a ponta:
// buscar -> filtrar bem avaliados -> Claude agrupa por produto -> ranquear ->
// procurar o mesmo produto em outros vendedores -> Claude confirma -> guardar a oferta mais barata.

import { verificarChoice, verificarChoiceAtivo } from "./choice.js";
import { config } from "./config.js";
import { agruparAnuncios, confirmarMesmoProduto, type Agrupamento, type PedidoComparacao } from "./llm.js";
import { agruparDemo, confirmarDemo } from "./llm-demo.js";
import { bemAvaliado, buscarEmTudo, modoDemo } from "./sources/index.js";
import { lerTema, registrarAtualizacoes, salvarTema, slugTema } from "./store.js";
import type { Anuncio, Atualizacao, Oferta, Produto, Tema } from "./types.js";

const agrupar = (tema: string, a: Anuncio[], c: { id: string; nome: string }[]): Promise<Agrupamento> =>
  modoDemo ? agruparDemo(tema, a) : agruparAnuncios(tema, a, c);
const confirmar = (p: PedidoComparacao[]) => (modoDemo ? confirmarDemo(p) : confirmarMesmoProduto(p));

/** Ofertas que não aparecem numa busca há mais que isso saem da lista. */
const VALIDADE_OFERTA_MS = 7 * 864e5;

/** Média bayesiana: nota com poucas vendas puxa para 4,5 até ganhar volume. */
function pontuacao(p: Pick<Produto, "nota" | "vendas">): number {
  const m = 50;
  const c = 4.5;
  return (p.vendas / (p.vendas + m)) * p.nota + (m / (p.vendas + m)) * c;
}

function oferta(a: Anuncio, agora: string, anterior?: Oferta): Oferta {
  return {
    ...a,
    // O selo Choice achado antes (pela API ou pelo verificador) não se perde se a busca de hoje não trouxer.
    choice: a.choice ?? anterior?.choice ?? null,
    choiceVerificadoEm: anterior?.choiceVerificadoEm,
    vistoEm: agora,
  };
}

function recalcular(p: Produto): void {
  p.ofertas.sort((a, b) => a.preco - b.preco);
  const comNota = p.ofertas.filter((o) => o.nota !== null);
  const vendas = comNota.reduce((s, o) => s + o.vendas, 0);
  p.vendas = p.ofertas.reduce((s, o) => s + o.vendas, 0);
  p.nota = vendas
    ? Math.round((comNota.reduce((s, o) => s + (o.nota ?? 0) * o.vendas, 0) / vendas) * 100) / 100
    : comNota.length
      ? Math.round((comNota.reduce((s, o) => s + (o.nota ?? 0), 0) / comNota.length) * 100) / 100
      : 0;
  p.imagem = p.imagem || p.ofertas.find((o) => o.imagem)?.imagem || "";
}

export async function garimparTema(nomeTema: string): Promise<{ tema: Tema; atualizacoes: Atualizacao[] }> {
  const agora = new Date().toISOString();
  const slug = slugTema(nomeTema);
  if (!slug) throw new Error(`Tema inválido: "${nomeTema}"`);

  const tema: Tema = (await lerTema(slug)) ?? {
    slug,
    nome: nomeTema,
    criadoEm: agora,
    atualizadoEm: agora,
    produtos: [],
    descartados: [],
  };
  const atualizacoes: Atualizacao[] = [];
  if (tema.criadoEm === agora) {
    atualizacoes.push({ quando: agora, tipo: "novo_tema", tema: slug, texto: `Tema "${nomeTema}" adicionado ao garimpo` });
  }
  const melhorAntes = new Map(tema.produtos.map((p) => [p.id, p.ofertas[0]?.preco]));

  // 1) Buscar o tema nas lojas.
  console.log(`\n== ${nomeTema} ==`);
  const termos = [`${nomeTema} action figure`, `${nomeTema} figure`];
  const vistos = new Map<string, Anuncio>();
  for (const termo of termos) for (const a of await buscarEmTudo(termo)) vistos.set(a.chave, a);
  const bons = [...vistos.values()].filter(bemAvaliado);
  console.log(`${vistos.size} anúncios encontrados, ${bons.length} bem avaliados`);

  // 2) Só manda ao Claude o que ainda não foi classificado.
  const jaClassificados = new Set(tema.descartados);
  for (const p of tema.produtos) {
    for (const o of p.ofertas) jaClassificados.add(o.chave);
    // Só os confirmados: um anúncio recusado como "não é o mesmo que P" pode ser outro produto do tema.
    for (const [c, igual] of Object.entries(p.comparados)) if (igual) jaClassificados.add(c);
  }
  const novos = bons.filter((a) => !jaClassificados.has(a.chave));
  console.log(`${novos.length} anúncios novos para classificar`);

  if (novos.length) {
    const g = await agrupar(nomeTema, novos, tema.produtos.map((p) => ({ id: p.id, nome: p.nome })));
    tema.descartados = [...new Set([...tema.descartados, ...g.descartados])].slice(-3000);
    const porChave = new Map(novos.map((a) => [a.chave, a]));

    for (const grupo of g.produtos) {
      const anuncios = grupo.anuncios.map((c) => porChave.get(c)).filter((a): a is Anuncio => Boolean(a));
      if (!anuncios.length) continue;
      let p = tema.produtos.find((x) => x.id === grupo.id);
      if (!p) {
        p = {
          id: grupo.id,
          nome: grupo.nome,
          personagem: grupo.personagem,
          fabricante: grupo.fabricante,
          busca: grupo.busca,
          riscoPirataria: grupo.risco_pirataria,
          motivoRisco: grupo.motivo_risco,
          nota: 0,
          vendas: 0,
          imagem: "",
          ofertas: [],
          comparados: {},
          descobertoEm: agora,
          atualizadoEm: agora,
        };
        tema.produtos.push(p);
      }
      for (const a of anuncios) {
        p.comparados[a.chave] = true;
        const i = p.ofertas.findIndex((o) => o.chave === a.chave);
        if (i >= 0) p.ofertas[i] = oferta(a, agora, p.ofertas[i]);
        else p.ofertas.push(oferta(a, agora));
      }
      recalcular(p);
    }
  }

  // Preço atualizado para ofertas conhecidas que voltaram na busca.
  for (const p of tema.produtos) {
    p.ofertas = p.ofertas.map((o) => {
      const a = vistos.get(o.chave);
      return a ? oferta(a, agora, o) : o;
    });
  }

  // 3) Ficar com os mais bem avaliados.
  tema.produtos.forEach(recalcular);
  tema.produtos.sort((a, b) => pontuacao(b) - pontuacao(a));
  tema.produtos = tema.produtos.slice(0, config.produtosPorTema);

  // 4) Procurar o mesmo produto em outros vendedores.
  const pedidos: PedidoComparacao[] = [];
  const candidatosPorProduto = new Map<string, Anuncio[]>();
  for (const p of tema.produtos) {
    const achados = (await buscarEmTudo(p.busca, 1)).filter(bemAvaliado);
    candidatosPorProduto.set(p.id, achados);
    const ineditos = achados.filter((a) => !(a.chave in p.comparados)).slice(0, 40);
    if (ineditos.length) {
      const ref = p.ofertas[0];
      pedidos.push({
        produto: {
          id: p.id,
          nome: p.nome,
          fabricante: p.fabricante,
          referencia: ref ? `${ref.titulo} (R$ ${ref.preco.toFixed(2)})` : p.nome,
        },
        candidatos: ineditos,
      });
    }
  }
  console.log(`Comparando vendedores de ${pedidos.length} produtos`);
  const confirmados = pedidos.length ? await confirmar(pedidos) : new Map<string, Set<string>>();

  for (const p of tema.produtos) {
    const pedido = pedidos.find((x) => x.produto.id === p.id);
    const iguais = confirmados.get(p.id) ?? new Set<string>();
    for (const c of pedido?.candidatos ?? []) p.comparados[c.chave] = iguais.has(c.chave);

    for (const a of candidatosPorProduto.get(p.id) ?? []) {
      if (!p.comparados[a.chave]) continue;
      const i = p.ofertas.findIndex((o) => o.chave === a.chave);
      if (i >= 0) p.ofertas[i] = oferta(a, agora, p.ofertas[i]);
      else p.ofertas.push(oferta(a, agora));
    }
    // Ofertas sumidas há muito tempo saem (anúncio removido, esgotado etc.).
    p.ofertas = p.ofertas.filter((o) => Date.now() - Date.parse(o.vistoEm) < VALIDADE_OFERTA_MS);
    // Limita o histórico de decisões para o arquivo não crescer sem fim.
    const chaves = Object.keys(p.comparados);
    if (chaves.length > 800) for (const c of chaves.slice(0, chaves.length - 800)) delete p.comparados[c];
    recalcular(p);
    p.atualizadoEm = agora;
  }
  tema.produtos = tema.produtos.filter((p) => p.ofertas.length > 0);

  // 5) Verificador próprio de Choice (opcional): só as 3 ofertas mais baratas de cada produto.
  if (verificarChoiceAtivo() && !modoDemo) {
    await verificarChoice(tema.produtos.flatMap((p) => p.ofertas.slice(0, 3)));
  }

  // 6) Feed de atualizações.
  for (const p of tema.produtos) {
    const melhor = p.ofertas[0];
    if (!melhor) continue;
    const antes = melhorAntes.get(p.id);
    if (antes === undefined) {
      atualizacoes.push({
        quando: agora,
        tipo: "novo_produto",
        tema: slug,
        produtoId: p.id,
        texto: `${p.nome}: melhor preço R$ ${melhor.preco.toFixed(2)} (${melhor.fonte}, ${p.ofertas.length} vendedores comparados)`,
        preco: melhor.preco,
        url: melhor.url,
      });
    } else if (melhor.preco <= antes * (1 - config.quedaMinimaAlerta)) {
      atualizacoes.push({
        quando: agora,
        tipo: "preco_caiu",
        tema: slug,
        produtoId: p.id,
        texto: `${p.nome}: caiu de R$ ${antes.toFixed(2)} para R$ ${melhor.preco.toFixed(2)} (${melhor.fonte})`,
        preco: melhor.preco,
        precoAnterior: antes,
        url: melhor.url,
      });
    }
  }

  tema.atualizadoEm = agora;
  await salvarTema(tema);
  await registrarAtualizacoes(atualizacoes);
  console.log(`${tema.produtos.length} produtos no tema, ${atualizacoes.length} atualizações`);
  return { tema, atualizacoes };
}
