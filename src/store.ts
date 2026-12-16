// Persistência em JSON dentro da pasta do site, para o painel ler direto (sem servidor).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";
import { modoDemo } from "./sources/index.js";
import type { Atualizacao, Tema } from "./types.js";

export const pasta = modoDemo && !process.env.PASTA_DADOS ? ".demo-data" : config.pastaDados;

async function ler<T>(arquivo: string, padrao: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path.join(pasta, arquivo), "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return padrao;
    throw e;
  }
}

async function gravar(arquivo: string, dados: unknown): Promise<void> {
  const destino = path.join(pasta, arquivo);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, JSON.stringify(dados, null, 1) + "\n", "utf8");
}

export interface IndiceTema {
  slug: string;
  nome: string;
  produtos: number;
  atualizadoEm: string;
}

export function slugTema(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

export const lerIndice = () => ler<IndiceTema[]>("temas.json", []);
export const lerTema = (slug: string) => ler<Tema | null>(`temas/${slug}.json`, null);
export const lerAtualizacoes = () => ler<Atualizacao[]>("atualizacoes.json", []);

export async function salvarTema(tema: Tema): Promise<void> {
  await gravar(`temas/${tema.slug}.json`, tema);
  const indice = (await lerIndice()).filter((t) => t.slug !== tema.slug);
  indice.push({ slug: tema.slug, nome: tema.nome, produtos: tema.produtos.length, atualizadoEm: tema.atualizadoEm });
  indice.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  await gravar("temas.json", indice);
}

export async function registrarAtualizacoes(novas: Atualizacao[]): Promise<void> {
  if (!novas.length) return;
  const todas = [...novas, ...(await lerAtualizacoes())].slice(0, config.maxAtualizacoes);
  await gravar("atualizacoes.json", todas);
}
