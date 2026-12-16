import react from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";

// Em desenvolvimento, DADOS_DEMO=../.demo-data serve os dados falsos do modo demo em /data,
// sem misturar com os dados reais de web/public/data.
function dadosDemo(pasta: string): Plugin {
  const raiz = path.resolve(pasta);
  return {
    name: "dados-demo",
    configureServer(server) {
      server.middlewares.use("/data", async (req, res, next) => {
        const alvo = path.resolve(raiz, "." + decodeURIComponent((req.url ?? "/").split("?")[0]!));
        if (!alvo.startsWith(raiz + path.sep)) return next();
        try {
          const corpo = await readFile(alvo);
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(corpo);
        } catch {
          res.statusCode = 404;
          res.end();
        }
      });
    },
  };
}

// base relativo: funciona em https://<usuario>.github.io/<repo>/ sem configurar nada.
export default defineConfig({
  plugins: [react(), ...(process.env.DADOS_DEMO ? [dadosDemo(process.env.DADOS_DEMO)] : [])],
  base: "./",
});
