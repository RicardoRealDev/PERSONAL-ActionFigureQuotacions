import type { Risco } from "../../../src/types.ts";
import { FILTROS_PADRAO, type Filtros, type Ordem, type Origem } from "../filtros.ts";

interface Props {
  filtros: Filtros;
  mudar: (f: Partial<Filtros>) => void;
  temas: { slug: string; nome: string }[];
  aberto: boolean;
  fechar: () => void;
  total: number;
}

const RISCOS: { valor: Risco; rotulo: string }[] = [
  { valor: "baixo", rotulo: "Baixo" },
  { valor: "medio", rotulo: "Médio" },
  { valor: "alto", rotulo: "Alto" },
];

export function PainelFiltros({ filtros: f, mudar, temas, aberto, fechar, total }: Props) {
  return (
    <>
      <div className={`veu ${aberto ? "visivel" : ""}`} onClick={fechar} aria-hidden />
      <aside className={`filtros ${aberto ? "aberto" : ""}`} aria-label="Filtros de compra">
        <div className="filtros-topo">
          <h2>Filtros de compra</h2>
          <button className="link" onClick={() => mudar({ ...FILTROS_PADRAO, tema: f.tema, ordem: f.ordem })}>
            Limpar
          </button>
        </div>

        <label className="campo">
          <span>Buscar</span>
          <input
            type="search"
            placeholder="Personagem, linha, marca…"
            value={f.busca}
            onChange={(e) => mudar({ busca: e.target.value })}
          />
        </label>

        <label className="campo">
          <span>Tema</span>
          <select value={f.tema} onChange={(e) => mudar({ tema: e.target.value })}>
            <option value="">Todos os temas</option>
            {temas.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>

        <label className="campo">
          <span>Ordenar por</span>
          <select value={f.ordem} onChange={(e) => mudar({ ordem: e.target.value as Ordem })}>
            <option value="economia">Maior economia</option>
            <option value="preco">Menor preço</option>
            <option value="nota">Melhor avaliação</option>
            <option value="vendas">Mais vendidos</option>
            <option value="recentes">Mais recentes</option>
          </select>
        </label>

        <fieldset className="grupo">
          <legend>Loja</legend>
          <label className="check">
            <input type="checkbox" checked={f.shopee} onChange={(e) => mudar({ shopee: e.target.checked })} />
            <span className="selo shopee">Shopee</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={f.aliexpress} onChange={(e) => mudar({ aliexpress: e.target.checked })} />
            <span className="selo aliexpress">AliExpress</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={f.soChoice} onChange={(e) => mudar({ soChoice: e.target.checked })} />
            <span>
              Só <span className="selo choice">Choice</span>
            </span>
          </label>
          <p className="ajuda">Choice só aparece quando confirmado pela API ou pelo verificador.</p>
        </fieldset>

        <fieldset className="grupo">
          <legend>Origem</legend>
          <div className="segmentado">
            {(["todas", "nacional", "internacional"] as Origem[]).map((o) => (
              <button key={o} className={f.origem === o ? "ativo" : ""} onClick={() => mudar({ origem: o })}>
                {o === "todas" ? "Todas" : o === "nacional" ? "Nacional" : "Importado"}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="grupo">
          <legend>Preço (R$)</legend>
          <div className="lado-a-lado">
            <input
              inputMode="decimal"
              placeholder="mín."
              value={f.precoMin}
              onChange={(e) => mudar({ precoMin: e.target.value })}
              aria-label="Preço mínimo"
            />
            <span>até</span>
            <input
              inputMode="decimal"
              placeholder="máx."
              value={f.precoMax}
              onChange={(e) => mudar({ precoMax: e.target.value })}
              aria-label="Preço máximo"
            />
          </div>
        </fieldset>

        <label className="campo">
          <span>
            Nota mínima do vendedor: <b>{f.notaMin ? f.notaMin.toFixed(1) : "qualquer"}</b>
          </span>
          <input
            type="range"
            min={0}
            max={5}
            step={0.1}
            value={f.notaMin}
            onChange={(e) => mudar({ notaMin: Number(e.target.value) })}
          />
        </label>

        <label className="campo">
          <span>
            Vendas mínimas do anúncio: <b>{f.vendasMin || "qualquer"}</b>
          </span>
          <input
            type="range"
            min={0}
            max={1000}
            step={10}
            value={f.vendasMin}
            onChange={(e) => mudar({ vendasMin: Number(e.target.value) })}
          />
        </label>

        <label className="campo">
          <span>
            Economia mínima vs. mediana: <b>{f.economiaMin ? `${f.economiaMin}%` : "qualquer"}</b>
          </span>
          <input
            type="range"
            min={0}
            max={60}
            step={5}
            value={f.economiaMin}
            onChange={(e) => mudar({ economiaMin: Number(e.target.value) })}
          />
        </label>

        <label className="campo">
          <span>
            Vendedores comparados: <b>{f.minVendedores > 1 ? `${f.minVendedores}+` : "qualquer"}</b>
          </span>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={f.minVendedores}
            onChange={(e) => mudar({ minVendedores: Number(e.target.value) })}
          />
        </label>

        <fieldset className="grupo">
          <legend>Risco de pirataria</legend>
          <div className="segmentado multi">
            {RISCOS.map((r) => (
              <button
                key={r.valor}
                className={`${f.riscos[r.valor] ? "ativo" : ""} risco-${r.valor}`}
                aria-pressed={f.riscos[r.valor]}
                onClick={() => mudar({ riscos: { ...f.riscos, [r.valor]: !f.riscos[r.valor] } })}
              >
                {r.rotulo}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={f.soNovos} onChange={(e) => mudar({ soNovos: e.target.checked })} />
          <span>Só achados dos últimos 7 dias</span>
        </label>

        <button className="primario so-celular" onClick={fechar}>
          Ver {total} {total === 1 ? "produto" : "produtos"}
        </button>
      </aside>
    </>
  );
}
