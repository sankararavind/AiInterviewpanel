import { db, type InterviewRow, type ReportRow } from "../db/index.js";
import {
  EVALUATOR_PROMPT,
  REPORT_SCHEMA,
  type Report,
} from "../prompts/reportSchema.js";
import { getVisibleMessages } from "./interviewService.js";
import { ai, MODEL } from "./ai.js";

export function getReport(interviewId: string): ReportRow | undefined {
  return db
    .prepare(`SELECT * FROM reports WHERE interview_id = ?`)
    .get(interviewId) as ReportRow | undefined;
}

const clampScore = (n: unknown): number => {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return 1;
  return Math.min(10, Math.max(1, v));
};

/**
 * Generates the structured evaluation report for a completed interview.
 * Idempotent: returns the existing report if one was already generated.
 */
export async function generateReport(interview: InterviewRow): Promise<Report> {
  const existing = getReport(interview.id);
  if (existing) return JSON.parse(existing.report_json) as Report;

  // Flatten the transcript into a single labeled prompt — more robust for
  // evaluation than replaying it as alternating turns.
  const transcript = getVisibleMessages(interview.id)
    .map((m) => `${m.role === "assistant" ? "Interviewer" : "Candidate"}: ${m.content}`)
    .join("\n\n");

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Here is the full interview transcript:\n\n${transcript}\n\nProduce the structured evaluation report for this interview now.`,
          },
        ],
      },
    ],
    config: {
      systemInstruction: `${EVALUATOR_PROMPT}\n\nRole interviewed for: ${interview.role} (${interview.experience_level} level)`,
      responseMimeType: "application/json",
      responseSchema: REPORT_SCHEMA,
    },
  });

  const raw = JSON.parse(response.text ?? "{}") as Report;

  // Defensively clamp scores to the 1-10 range (schema can't enforce it).
  const report: Report = {
    ...raw,
    overall_score: clampScore(raw.overall_score),
    questions: (raw.questions ?? []).map((q) => ({
      ...q,
      score: clampScore(q.score),
    })),
  };

  db.prepare(
    `INSERT INTO reports (interview_id, report_json, overall_score, recommendation)
     VALUES (?, ?, ?, ?)`
  ).run(interview.id, JSON.stringify(report), report.overall_score, report.recommendation);
  db.prepare(`UPDATE interviews SET status = 'reported' WHERE id = ?`).run(interview.id);

  return report;
}
