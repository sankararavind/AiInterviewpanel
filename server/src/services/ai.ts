import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";

// Singleton Gemini client — reads GEMINI_API_KEY from config.
export const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

export const MODEL = config.geminiModel;

/** Maps a Gemini SDK error to an HTTP status + user-facing message. */
export function describeAiError(err: unknown): { status: number; userMessage: string } {
  const e = err as { status?: number; message?: string } | null;
  const status = typeof e?.status === "number" ? e.status : 0;
  const msg = e?.message ?? "";

  if (status === 429 || /quota|rate limit|resource_exhausted/i.test(msg)) {
    return {
      status: 429,
      userMessage:
        "The AI has hit its free-tier rate limit. Wait a minute and try again.",
    };
  }
  if (status === 401 || status === 403 || /api[_ ]?key|permission|unauthor/i.test(msg)) {
    return {
      status: 500,
      userMessage:
        "The server's AI key is missing or invalid. Check GEMINI_API_KEY in your .env file.",
    };
  }
  if (status === 400) {
    return {
      status: 400,
      userMessage: "The AI request was invalid (for example, an unreadable PDF).",
    };
  }
  return { status: 502, userMessage: "The AI service returned an error. Please try again." };
}
