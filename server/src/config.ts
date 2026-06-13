import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// .env lives at the repo root (one level above server/)
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config(); // also allow server/.env to override

if (!process.env.GEMINI_API_KEY) {
  console.error(
    "FATAL: GEMINI_API_KEY is not set. Copy .env.example to .env at the repo root and add your free Google AI Studio key (https://aistudio.google.com/apikey)."
  );
  process.exit(1);
}

export const config = {
  port: Number(process.env.PORT) || 3001,
  jwtSecret: process.env.JWT_SECRET || "dev-only-insecure-secret",
  dataDir: path.resolve(__dirname, "../data"),
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash", // free-tier model with available quota
};
