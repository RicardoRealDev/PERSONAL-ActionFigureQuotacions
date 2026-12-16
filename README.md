# PERSONAL-ActionFigureQuotacions

Agente que garimpa action figures baratas na **Shopee** e no **AliExpress** para revenda, e um painel em React (GitHub Pages) com filtros de compra.

## Como funciona

1. Você manda um tema (ex.: `naruto`, `hunter x hunter`) pelo botão **Garimpar** do painel.
2. O agente busca `"<tema> action figure"` e `"<tema> figure"` nas lojas configuradas e fica só com anúncios bem avaliados (nota ≥ 4,6 e ≥ 5 vendas, ajustável).
3. O **Claude** agrupa os anúncios por produto (mesmo personagem, versão, linha e tamanho), descarta o que não é figure (chaveiro, pôster, camiseta…) e marca o **risco de pirataria**.
4. Para cada produto entre os mais bem avaliados, o agente procura **outros vendedores do mesmo produto**, o Claude confirma quais são exatamente o mesmo item, e o painel mostra **o mais barato** e quanto ele fica abaixo da mediana.
5. Todo dia o agente refaz o garimpo de todos os temas e registra **produtos novos** e **quedas de preço** na aba Atualizações.

Ele **não compra nada**: só encontra, compara e mostra o link.

```
src/            agente (TypeScript, roda no GitHub Actions)
  sources/      Shopee e AliExpress (APIs oficiais de afiliado) + dados demo
  llm.ts        chamadas ao Claude (agrupar e confirmar o mesmo produto)
  agent.ts      fluxo do garimpo
  choice.ts     verificador próprio de AliExpress Choice (experimental)
web/            painel React + Vite (GitHub Pages)
  public/data/  JSON gerado pelo agente (o painel lê daqui)
```

## Configurar (uma vez)

1. **Deixar o repositório público**: Settings → General → Danger Zone → Change visibility → Public.
   No plano gratuito, o GitHub Pages só funciona em repositório público. Com o repo público, só o dono do repositório consegue disparar o agente por issue.
2. **Ligar o GitHub Pages**: Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. **Cadastrar as chaves** em Settings → Secrets and variables → Actions → *New repository secret*:

   | Secret | De onde vem |
   |---|---|
   | `ANTHROPIC_API_KEY` | [platform.claude.com](https://platform.claude.com) → API Keys |
   | `SHOPEE_APP_ID`, `SHOPEE_SECRET` | Programa de afiliados da Shopee ([affiliate.shopee.com.br](https://affiliate.shopee.com.br)) → Open API. Precisa ser aprovado como afiliado. |
   | `ALIEXPRESS_APP_KEY`, `ALIEXPRESS_APP_SECRET` | [AliExpress Open Platform](https://openservice.aliexpress.com) → crie um app do tipo *Affiliate* |
   | `ALIEXPRESS_TRACKING_ID` (opcional) | [AliExpress Portals](https://portals.aliexpress.com) → Tracking ID |

   Basta uma das duas lojas para funcionar; a que não tiver chave é ignorada.
4. Faça o merge deste código na `main`. Os workflows só disparam pela `main`.

## Usar

- **Novo tema**: digite no painel e clique em **Garimpar**. Abre uma issue `tema: naruto` já preenchida; é só criar. O agente roda, comenta na issue quando termina e fecha a issue. Vários temas de uma vez: `naruto, hunter x hunter`.
- **Rodar na hora**: Actions → *Agente de garimpo* → *Run workflow* (com tema, ou vazio para atualizar todos).
- **Automático**: todo dia às 06:17 (Brasília) todos os temas são atualizados.

### Filtros do painel

Busca por texto · tema · loja (Shopee/AliExpress) · **só Choice** · nacional/importado · faixa de preço · nota mínima do vendedor · vendas mínimas · economia mínima vs. mediana · mínimo de vendedores comparados · risco de pirataria (baixo/médio/alto) · só novidades dos últimos 7 dias.
Ordenar por maior economia, menor preço, melhor avaliação, mais vendidos ou mais recentes. Os filtros valem por oferta: se você desmarca a Shopee, o "mais barato" passa a ser o mais barato do AliExpress. Os filtros ficam salvos no navegador.

## AliExpress Choice

A API oficial de afiliados do AliExpress **não documenta um campo que diga se o item é Choice**. Então:

- Se a resposta da API trouxer algum campo de Choice, o agente usa (`DEBUG_CAMPOS=1` imprime os campos que vieram).
- **Verificador próprio (experimental)**: com a variável `VERIFICAR_CHOICE=1`, o agente abre a página das 3 ofertas mais baratas de cada produto num navegador headless e procura o marcador de Choice. O AliExpress tem anti-bot e pode mostrar captcha para IPs do GitHub Actions; nesse caso a oferta fica "não verificada" e o resto segue normal. Se o site mudar e o marcador parar de bater, ajuste a regex em `CHOICE_REGEX` sem mexer no código. Raspar páginas vai contra os termos de uso do AliExpress: use por sua conta.
- O filtro **Só Choice** mostra apenas ofertas confirmadas. `SO_CHOICE=1` faz o agente guardar só AliExpress Choice.

## Ajustes (variáveis)

Em Settings → Secrets and variables → Actions → **Variables**:

| Variável | Padrão | O que faz |
|---|---|---|
| `NOTA_MINIMA` | `4.6` | nota mínima (0–5) para o anúncio entrar |
| `VENDAS_MINIMAS` | `5` | vendas mínimas para a nota valer |
| `PRODUTOS_POR_TEMA` | `12` | quantos produtos (os mais bem avaliados) manter por tema |
| `SO_CHOICE` | – | `1` = no AliExpress, só itens Choice confirmados |
| `VERIFICAR_CHOICE` | – | `1` = liga o verificador próprio de Choice |
| `CHOICE_REGEX` | – | regex extra para reconhecer Choice no HTML da página |
| `CLAUDE_MODEL` | `claude-opus-5-5` | modelo do Claude usado nas análises |

## Custos e limites

- **Claude**: cada rodada manda ao Claude só os anúncios que ele ainda não viu (o resultado fica guardado no JSON do tema). A primeira rodada de um tema é a mais cara; as atualizações diárias custam bem menos. Acompanhe o gasto no console da Anthropic.
- **Preços** são os da busca da API, **sem frete e sem impostos de importação**. Confira no anúncio antes de comprar.
- O risco de pirataria é uma estimativa do Claude pelo título e pelo preço, não uma garantia.
- Ofertas que somem das buscas por 7 dias saem do painel.

## Rodar localmente

```bash
npm ci && npm ci --prefix web
npm run painel:demo      # dados falsos, sem chave nenhuma: abre o painel em http://localhost:5173
```

Com chaves de verdade (num arquivo `.env` que não vai para o git, ou exportadas no terminal):

```bash
npm run tema -- "naruto"   # grava em web/public/data
npm run painel
```
