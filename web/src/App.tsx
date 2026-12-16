import { useEffect, useMemo, useState } from "react";
import { CartaoProduto } from "./components/CartaoProduto.tsx";
import { Feed } from "./components/Feed.tsx";
import { PainelFiltros } from "./components/PainelFiltros.tsx";
import { repoGithub, useDados } from "./dados.ts";
import { FILTROS_PADRAO, aplicarFiltros, filtrosAtivos, type Filtros } from "./filtros.ts";

const CHAVE_FILTROS = "garimpo.filtros.v1";

function filtrosSalvos(): Filtros {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_FILTROS) ?? "null") as Partial<Filtros> | null;
    return salvo ? { ...FILTROS_PADRAO, ...salvo, riscos: { ...FILTROS_PADRAO.riscos, ...salvo.riscos } } : FILTROS_PADRAO;
  } catch {
    return FILTROS_PADRAO;
  }
}

function NovoTema() {
  const [tema, setTema] = useState("");
  const repo = repoGithub();
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const t = tema.trim();
    if (!t || !repo) return;
    const url = new URL(`https://github.com/${repo}/issues/new`);
    url.searchParams.set("title", `tema: ${t}`);
    url.searchParams.set(
      "body",
      "Crie a issue sem mudar o título. O agente começa sozinho, comenta aqui quando terminar e fecha a issue.\n\nVários de uma vez: `tema: naruto, hunter x hunter`",
    );
    window.open(url, "_blank", "noopener");
    setTema("");
  };
  return (
    <form className="novo-tema" onSubmit={enviar}>
      <input
        placeholder="Novo tema: naruto, hxh, one piece…"
        value={tema}
        onChange={(e) => setTema(e.target.value)}
        aria-label="Novo tema para garimpar"
      />
      <button className="primario" disabled={!tema.trim() || !repo} title={repo ? "" : "Abra pelo GitHub Pages"}>
        Garimpar
      </button>
    </form>
  );
}

export function App() {
  const { dados, erro } = useDados();
  const [filtros, setFiltros] = useState<Filtros>(filtrosSalvos);
  const [aba, setAba] = useState<"ofertas" | "atualizacoes">("ofertas");
  const [painelAberto, setPainelAberto] = useState(false);

  useEffect(() => localStorage.setItem(CHAVE_FILTROS, JSON.stringify(filtros)), [filtros]);
  useEffect(() => {
    document.body.style.overflow = painelAberto ? "hidden" : "";
  }, [painelAberto]);

  const mudar = (f: Partial<Filtros>) => setFiltros((atual) => ({ ...atual, ...f }));
  const temas = dados?.temas ?? [];
  const visiveis = useMemo(() => aplicarFiltros(temas, filtros), [temas, filtros]);
  const feed = useMemo(
    () => (dados?.atualizacoes ?? []).filter((a) => !filtros.tema || a.tema === filtros.tema),
    [dados, filtros.tema],
  );
  const nomeTema = (slug: string) => temas.find((t) => t.slug === slug)?.nome ?? slug;
  const nAtivos = filtrosAtivos(filtros);
  const repo = repoGithub();

  return (
    <div className="app">
      <header className="topo">
        <div className="marca">
          <span className="logo" aria-hidden>
            🧸
          </span>
          <div>
            <h1>Garimpo de Action Figures</h1>
            <p className="mudo pequeno">
              {dados?.atualizadoEm
                ? `Atualizado em ${new Date(dados.atualizadoEm).toLocaleString("pt-BR")}`
                : "Shopee + AliExpress, comparando vendedores do mesmo produto"}
            </p>
          </div>
        </div>
        <NovoTema />
      </header>

      <nav className="temas" aria-label="Temas">
        <button className={!filtros.tema ? "ativo" : ""} onClick={() => mudar({ tema: "" })}>
          Todos
        </button>
        {temas.map((t) => (
          <button key={t.slug} className={filtros.tema === t.slug ? "ativo" : ""} onClick={() => mudar({ tema: t.slug })}>
            {t.nome} <span className="contador">{t.produtos.length}</span>
          </button>
        ))}
      </nav>

      <div className="corpo">
        <PainelFiltros
          filtros={filtros}
          mudar={mudar}
          temas={temas}
          aberto={painelAberto}
          fechar={() => setPainelAberto(false)}
          total={visiveis.length}
        />

        <main>
          <div className="barra">
            <div className="segmentado">
              <button className={aba === "ofertas" ? "ativo" : ""} onClick={() => setAba("ofertas")}>
                Ofertas <span className="contador">{visiveis.length}</span>
              </button>
              <button className={aba === "atualizacoes" ? "ativo" : ""} onClick={() => setAba("atualizacoes")}>
                Atualizações <span className="contador">{feed.length}</span>
              </button>
            </div>
            <button className="secundario so-celular" onClick={() => setPainelAberto(true)}>
              Filtros{nAtivos ? ` (${nAtivos})` : ""}
            </button>
          </div>

          {erro && <p className="erro">Não consegui carregar os dados: {erro}</p>}
          {!dados && !erro && <p className="vazio">Carregando…</p>}

          {dados && aba === "ofertas" && (
            <>
              {temas.length === 0 ? (
                <div className="vazio">
                  <p>Nenhum tema garimpado ainda.</p>
                  <p className="mudo">Digite um tema acima (ex.: naruto) e clique em Garimpar.</p>
                </div>
              ) : visiveis.length === 0 ? (
                <div className="vazio">
                  <p>Nenhum produto passa nesses filtros.</p>
                  <button className="link" onClick={() => setFiltros({ ...FILTROS_PADRAO, tema: filtros.tema })}>
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <div className="grade">
                  {visiveis.map((v) => (
                    <CartaoProduto key={`${v.tema}/${v.produto.id}`} item={v} />
                  ))}
                </div>
              )}
              <p className="rodape pequeno mudo">
                Preços sem frete e sem impostos de importação. Economia = quanto o mais barato fica abaixo da mediana dos
                vendedores do mesmo produto.
                {repo && (
                  <>
                    {" "}
                    <a href={`https://github.com/${repo}/actions/workflows/agente.yml`} target="_blank" rel="noopener noreferrer">
                      Rodar o agente agora
                    </a>
                  </>
                )}
              </p>
            </>
          )}

          {dados && aba === "atualizacoes" && <Feed itens={feed} nomeTema={nomeTema} />}
        </main>
      </div>
    </div>
  );
}
