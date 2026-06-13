import type { NextFunction, Request, Response } from "express";
import { describeAiError } from "../services/ai.js";

// Maps errors (including Gemini SDK errors) to HTTP responses.
// Note: the SSE route handles its own post-header errors.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  const { status, userMessage } = describeAiError(err);
  if (status >= 500) {
    console.error("Server error:", err);
  }
  res.status(status === 0 ? 500 : status).json({ error: userMessage });
}
