import { useState } from "react";
import type { Oferta } from "../../../src/types.ts";
import { brl, type ProdutoVisivel } from "../filtros.ts";

const NOME_LOJA = { shopee: "Shopee", aliexpress: "AliExpress", demo: "Demo" } as const;
const ROTULO_RISCO = { baixo: "Risco baixo", medio: "Risco médio", alto: "Risco alto" } as const;

function Estrelas({ nota }: { nota: number | null }) {
  if (nota === null) return <span className="mudo">sem nota</span>;
  return (
    <span className="nota" title={`${nota.toFixed(2)} de 5`}>
      ★ {nota.toFixed(1)}
    </span>
  );
}

function Selos({ o }: { o: Oferta }) {
  return (
    <span className="selos">
      <span className={`selo ${o.fonte}`}>{NOME_LOJA[o.fonte]}</span>
      {o.choice === true && <span className="selo choice">Choice</span>}
      <span className="selo neutro">{o.internacional ? "Importado" : "Nacional"}</span>
    </span>
  );
}

export function CartaoProduto({ item }: { item: ProdutoVisivel }) {
  const [aberto, setAberto] = useState(false);
  const { produto: p, melhor, ofertas } = item;
  const outras = ofertas.slice(1);

  return (
    <article className="cartao">
      <div className="cartao-imagem">
        {p.imagem ? <img src={p.imagem} alt="" loading="lazy" /> : <div className="sem-imagem" aria-hidden>🧸</div>}
        <div className="cartao-marcas">
          {item.novo && <span className="selo novo">Novo</span>}
          <span className={`selo risco-${p.riscoPirataria}`} title={p.motivoRisco}>
            {ROTULO_RISCO[p.riscoPirataria]}
          </span>
        </div>
      </div>

      <div className="cartao-corpo">
        <p className="cartao-tema">{item.temaNome}</p>
        <h3 title={p.nome}>{p.nome}</h3>
        <p className="mudo pequeno">
          {p.fabricante} · <Estrelas nota={p.nota} /> · {p.vendas.toLocaleString("pt-BR")} vendas
        </p>

        <div className="melhor">
          <div>
            <span className="rotulo">Mais barato</span>
            <span className="preco">{brl(melhor.preco)}</span>
          </div>
          {item.economia > 0.5 && (
            <span className="economia" title={`Mediana das ofertas: ${brl(item.mediana)}`}>
              −{item.economiaPct.toFixed(0)}% <small>({brl(item.economia)})</small>
            </span>
          )}
        </div>
        <p className="pequeno">
          <Selos o={melhor} /> <span className="mudo">{melhor.loja}</span>
        </p>
        <p className="pequeno mudo">
          <Estrelas nota={melhor.nota} /> · {melhor.vendas.toLocaleString("pt-BR")} vendas · {p.ofertas.length}{" "}
          {p.ofertas.length === 1 ? "vendedor" : "vendedores"} comparados
        </p>

        <div className="acoes">
          <a className="primario" href={melhor.url} target="_blank" rel="noopener noreferrer">
            Ver na {NOME_LOJA[melhor.fonte]}
          </a>
          {outras.length > 0 && (
            <button className="secundario" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
              {aberto ? "Ocultar" : `+${outras.length} ofertas`}
            </button>
          )}
        </div>

        {aberto && (
          <ul className="outras">
            {outras.map((o) => (
              <li key={o.chave}>
                <a href={o.url} target="_blank" rel="noopener noreferrer">
                  <span className="preco-pequeno">{brl(o.preco)}</span>
                  <span className="pequeno">
                    <Selos o={o} />
                  </span>
                  <span className="pequeno mudo">
                    <Estrelas nota={o.nota} /> · {o.vendas} vendas · {o.loja}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
