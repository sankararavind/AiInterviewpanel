import type { Response } from "express";
import { randomUUID } from "node:crypto";
import { db, type InterviewRow, type MessageRow } from "../db/index.js";
import {
  buildInterviewContext,
  COMPLETION_SENTINEL,
  STABLE_PERSONA,
} from "../prompts/interviewer.js";
import { ai, MODEL } from "./ai.js";
import { sseSend } from "../utils/sse.js";

const KICKOFF_MESSAGE = "Begin the interview now.";

export function createInterview(params: {
  userId: number;
  role: string;
  experienceLevel: string;
  resumeSummary?: string | null;
}): InterviewRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO interviews (id, user_id, role, experience_level, resume_summary)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, params.userId, params.role, params.experienceLevel, params.resumeSummary ?? null);
  return getInterview(id, params.userId)!;
}

export function getInterview(id: string, userId: number): InterviewRow | undefined {
  return db
    .prepare(`SELECT * FROM interviews WHERE id = ? AND user_id = ?`)
    .get(id, userId) as InterviewRow | undefined;
}

export function listInterviews(userId: number) {
  return db
    .prepare(
      `SELECT i.id, i.role, i.experience_level, i.status, i.created_at,
              r.overall_score, r.recommendation
       FROM interviews i
       LEFT JOIN reports r ON r.interview_id = i.id
       WHERE i.user_id = ?
       ORDER BY i.created_at DESC`
    )
    .all(userId);
}

export function getVisibleMessages(interviewId: string): MessageRow[] {
  return db
    .prepare(
      `SELECT * FROM messages WHERE interview_id = ? AND hidden = 0 ORDER BY id`
    )
    .all(interviewId) as MessageRow[];
}

function getAllMessages(interviewId: string): MessageRow[] {
  return db
    .prepare(`SELECT * FROM messages WHERE interview_id = ? ORDER BY id`)
    .all(interviewId) as MessageRow[];
}

function insertMessage(
  interviewId: string,
  role: "user" | "assistant",
  content: string,
  hidden = false
): void {
  db.prepare(
    `INSERT INTO messages (interview_id, role, content, hidden) VALUES (?, ?, ?, ?)`
  ).run(interviewId, role, content, hidden ? 1 : 0);
}

function markComplete(interviewId: string): void {
  db.prepare(
    `UPDATE interviews SET status = 'complete', completed_at = datetime('now')
     WHERE id = ? AND status = 'in_progress'`
  ).run(interviewId);
}

/**
 * Runs one interview turn: persists the candidate's message (or a hidden kickoff
 * on the first call), streams the AI interviewer's reply to the SSE response,
 * persists the final assistant text, and detects interview completion via the
 * sentinel marker with a turn-count backstop.
 */
export async function streamTurn(
  interview: InterviewRow,
  userContent: string | undefined,
  res: Response
): Promise<void> {
  const existing = getAllMessages(interview.id);

  if (existing.length === 0) {
    // First turn: synthesize a hidden kickoff so the first Claude message is role:user.
    insertMessage(interview.id, "user", KICKOFF_MESSAGE, true);
  } else {
    const content = (userContent ?? "").trim();
    if (!content) {
      sseSend(res, { type: "error", message: "Message content is required." });
      res.end();
      return;
    }
    insertMessage(interview.id, "user", content);
  }

  // Deterministic completion: the interview ends after the candidate has given
  // `question_count` answers. We count visible (non-hidden) candidate answers —
  // the synthetic kickoff turn is hidden and doesn't count. This is more robust
  // than trusting the model to emit a sentinel after exactly N questions.
  const candidateAnswers = (db
    .prepare(
      `SELECT COUNT(*) AS n FROM messages WHERE interview_id = ? AND role = 'user' AND hidden = 0`
    )
    .get(interview.id) as { n: number }).n;
  const isFinalTurn = candidateAnswers >= interview.question_count;

  // Gemini uses "model" for the assistant role and a parts[] content shape.
  const contents = getAllMessages(interview.id).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  let systemInstruction = `${STABLE_PERSONA}\n\n${buildInterviewContext(interview)}`;
  if (isFinalTurn) {
    systemInstruction +=
      "\n\nIMPORTANT: The candidate has now answered all of the questions for this interview. Do NOT ask any further questions. Thank them warmly, give a brief professional closing (mention that their detailed feedback report will be available shortly), and end the interview.";
  }

  const stream = await ai.models.generateContentStream({
    model: MODEL,
    contents,
    config: { systemInstruction },
  });

  // Buffer a tail slightly longer than the sentinel so it never reaches the client
  // even when split across delta chunks.
  const HOLDBACK = COMPLETION_SENTINEL.length + 8;
  let tail = "";
  let fullText = "";
  for await (const chunk of stream) {
    const delta = chunk.text ?? "";
    if (!delta) continue;
    fullText += delta;
    tail += delta;
    if (tail.length > HOLDBACK) {
      const sendable = tail.slice(0, tail.length - HOLDBACK);
      tail = tail.slice(tail.length - HOLDBACK);
      if (sendable) sseSend(res, { type: "delta", text: sendable });
    }
  }

  const sentinelSeen = fullText.includes(COMPLETION_SENTINEL);
  const cleanText = fullText.replaceAll(COMPLETION_SENTINEL, "").trimEnd();

  // Flush the held-back tail, minus the sentinel.
  const cleanTail = tail.replaceAll(COMPLETION_SENTINEL, "").trimEnd();
  if (cleanTail) sseSend(res, { type: "delta", text: cleanTail });

  insertMessage(interview.id, "assistant", cleanText);

  // Complete after the Nth answer (deterministic), or early if the model emits
  // the sentinel itself.
  const interviewComplete = isFinalTurn || sentinelSeen;
  if (interviewComplete) markComplete(interview.id);

  sseSend(res, { type: "done", interviewComplete });
  res.end();
}
