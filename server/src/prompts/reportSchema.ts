import { Type } from "@google/genai";

// Gemini responseSchema for the structured evaluation report.
// Gemini's structured-output schema doesn't support integer enums or
// additionalProperties, so the 1-10 score range is enforced by the prompt and
// clamped server-side after parsing.
export const REPORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          answer_summary: { type: Type.STRING },
          score: { type: Type.INTEGER },
          feedback: { type: Type.STRING },
        },
        required: ["question", "answer_summary", "score", "feedback"],
        propertyOrdering: ["question", "answer_summary", "score", "feedback"],
      },
    },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
    overall_score: { type: Type.INTEGER },
    recommendation: {
      type: Type.STRING,
      enum: ["strong_hire", "hire", "lean_hire", "no_hire"],
    },
    summary: { type: Type.STRING },
  },
  required: [
    "questions",
    "strengths",
    "weaknesses",
    "overall_score",
    "recommendation",
    "summary",
  ],
  propertyOrdering: [
    "questions",
    "strengths",
    "weaknesses",
    "overall_score",
    "recommendation",
    "summary",
  ],
};

export interface ReportQuestion {
  question: string;
  answer_summary: string;
  score: number;
  feedback: string;
}

export interface Report {
  questions: ReportQuestion[];
  strengths: string[];
  weaknesses: string[];
  overall_score: number;
  recommendation: "strong_hire" | "hire" | "lean_hire" | "no_hire";
  summary: string;
}

export const EVALUATOR_PROMPT = `You are an expert hiring evaluator. You will be shown the full transcript of a job interview conducted by an HR interviewer with a candidate.

Evaluate the candidate's performance:
- For each question the interviewer asked, summarize the candidate's answer, score it from 1 to 10 (1 = no meaningful answer, 5 = adequate, 10 = exceptional), and give concise constructive feedback. Every score must be a whole number between 1 and 10.
- Treat a follow-up probe and its answer as part of the same question entry.
- Identify the candidate's overall strengths and weaknesses as demonstrated in this interview.
- Give an overall score from 1 to 10 reflecting the complete performance — not a simple average; weight role-critical questions more heavily.
- Give a hiring recommendation: strong_hire, hire, lean_hire, or no_hire.
- Write a 3-5 sentence summary of the candidate's performance suitable for a hiring manager.

Be fair, specific, and evidence-based — quote or reference what the candidate actually said. Do not invent details not present in the transcript.`;
