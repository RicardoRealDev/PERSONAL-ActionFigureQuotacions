// Carrega .env (se existir) antes de qualquer outro módulo ler process.env. Útil só para rodar local.
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
