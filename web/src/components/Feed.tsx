import type { Atualizacao } from "../../../src/types.ts";

const ICONE = { novo_produto: "🆕", preco_caiu: "📉", novo_tema: "📌" } as const;

function quando(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function Feed({ itens, nomeTema }: { itens: Atualizacao[]; nomeTema: (slug: string) => string }) {
  if (!itens.length) return <p className="vazio">Nenhuma atualização ainda.</p>;
  return (
    <ol className="feed">
      {itens.map((a, i) => (
        <li key={`${a.quando}-${i}`} className={`feed-item ${a.tipo}`}>
          <span className="feed-icone" aria-hidden>
            {ICONE[a.tipo]}
          </span>
          <div>
            <p>
              {a.url ? (
                <a href={a.url} target="_blank" rel="noopener noreferrer">
                  {a.texto}
                </a>
              ) : (
                a.texto
              )}
            </p>
            <p className="pequeno mudo">
              {nomeTema(a.tema)} · {quando(a.quando)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
