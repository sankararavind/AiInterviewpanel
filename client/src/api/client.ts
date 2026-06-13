export interface InterviewSummary {
  id: string;
  role: string;
  experience_level: string;
  status: "in_progress" | "complete" | "reported";
  created_at: string;
  overall_score: number | null;
  recommendation: string | null;
}

export interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
}

export interface InterviewDetail {
  id: string;
  role: string;
  experience_level: string;
  question_count: number;
  status: "in_progress" | "complete" | "reported";
  created_at: string;
  messages: Message[];
}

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

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: "include", ...init });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // non-JSON error body
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  signup: (email: string, password: string) =>
    request<{ id: number; email: string }>("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  login: (email: string, password: string) =>
    request<{ id: number; email: string }>("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ ok: true }>("/api/auth/logout", { method: "POST" }),
  me: () => request<{ id: number; email: string }>("/api/auth/me"),

  createInterview: (form: FormData) =>
    request<InterviewDetail>("/api/interviews", { method: "POST", body: form }),
  listInterviews: () => request<InterviewSummary[]>("/api/interviews"),
  getInterview: (id: string) => request<InterviewDetail>(`/api/interviews/${id}`),
  generateReport: (id: string) =>
    request<Report>(`/api/interviews/${id}/report`, { method: "POST" }),
  getReport: (id: string) => request<Report>(`/api/interviews/${id}/report`),
};

export interface TurnEvent {
  type: "delta" | "done" | "error";
  text?: string;
  interviewComplete?: boolean;
  message?: string;
}

/**
 * Sends one interview turn and consumes the SSE response.
 * EventSource is GET-only, so we read the POST body as a stream and parse
 * `data:` lines split on blank lines.
 */
export async function streamTurn(
  interviewId: string,
  content: string | null,
  onEvent: (e: TurnEvent) => void
): Promise<void> {
  const res = await fetch(`/api/interviews/${interviewId}/messages`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content === null ? {} : { content }),
  });

  if (!res.ok || !res.body) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // ignore
    }
    throw new ApiError(res.status, message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      const chunk = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      for (const line of chunk.split("\n")) {
        if (line.startsWith("data: ")) {
          onEvent(JSON.parse(line.slice(6)) as TurnEvent);
        }
      }
    }
  }
}
