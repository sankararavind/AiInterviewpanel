import { ai, MODEL } from "./ai.js";

/**
 * Summarizes an uploaded resume PDF with a single Gemini call. The summary
 * (not the PDF) is stored and injected into the interview system prompt, so the
 * PDF is never resent on subsequent turns.
 */
export async function summarizeResume(pdfBuffer: Buffer): Promise<string> {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: pdfBuffer.toString("base64"),
            },
          },
          {
            text: "Summarize this resume for a job interviewer who will use it to ask tailored interview questions. Cover: total years of experience, employers and roles held, key projects, technical and soft skills, education, certifications, and any notable gaps or career changes. Plain text, under 400 words.",
          },
        ],
      },
    ],
  });

  return (response.text ?? "").trim();
}

/** Cheap pre-flight validation before any API call. */
export function isPdf(buffer: Buffer): boolean {
  return buffer.length > 4 && buffer.subarray(0, 4).toString("latin1") === "%PDF";
}
