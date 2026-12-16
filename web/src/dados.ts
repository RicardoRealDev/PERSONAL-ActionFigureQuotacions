import { useEffect, useState } from "react";
import type { Atualizacao, Tema } from "../../src/types.ts";

export interface IndiceTema {
  slug: string;
  nome: string;
  produtos: number;
  atualizadoEm: string;
}

export interface Dados {
  temas: Tema[];
  atualizacoes: Atualizacao[];
  atualizadoEm: string | null;
}

async function json<T>(caminho: string, padrao: T): Promise<T> {
  // cache: "no-cache" para ver dados novos logo depois de cada rodada do agente.
  const r = await fetch(caminho, { cache: "no-cache" });
  if (r.status === 404) return padrao;
  if (!r.ok) throw new Error(`${caminho}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

export function useDados(): { dados: Dados | null; erro: string | null } {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const indice = await json<IndiceTema[]>("./data/temas.json", []);
      const temas = (await Promise.all(indice.map((t) => json<Tema | null>(`./data/temas/${t.slug}.json`, null)))).filter(
        (t): t is Tema => t !== null,
      );
      const atualizacoes = await json<Atualizacao[]>("./data/atualizacoes.json", []);
      const atualizadoEm = indice.map((t) => t.atualizadoEm).sort().at(-1) ?? null;
      setDados({ temas, atualizacoes, atualizadoEm });
    })().catch((e: Error) => setErro(e.message));
  }, []);

  return { dados, erro };
}

/** owner/repo do GitHub: vem do build (Actions) ou é deduzido da URL do GitHub Pages. */
export function repoGithub(): string | null {
  const doBuild = import.meta.env.VITE_GITHUB_REPO as string | undefined;
  if (doBuild) return doBuild;
  const m = location.hostname.match(/^([^.]+)\.github\.io$/);
  const repo = location.pathname.split("/").filter(Boolean)[0];
  return m && repo ? `${m[1]}/${repo}` : null;
}
