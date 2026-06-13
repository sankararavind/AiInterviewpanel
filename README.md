# AI Interview Panel

A practice-interview web app where an AI HR interviewer ("Maya") conducts a real
interview with you over chat, tailored to a job role you pick — optionally grounded
in your uploaded resume — and then produces a structured feedback report with
per-question scores, strengths, weaknesses, and a hiring recommendation.

Powered by Google Gemini (`gemini-2.0-flash`, free tier).

## Setup

1. **Prerequisites**: Node.js 20+ and an Anthropic API key
   (create one at https://platform.claude.com).

2. **Install dependencies** (from this folder):

   ```sh
   npm run install:all
   ```

3. **Configure environment**: copy `.env.example` to `.env` and fill in:

   ```
   GEMINI_API_KEY=AIza...      # free key from https://aistudio.google.com/apikey
   JWT_SECRET=any-long-random-string
   PORT=3001
   ```

4. **Run** (starts the Express API on :3001 and the Vite dev server on :5173):

   ```sh
   npm run dev
   ```

5. Open http://localhost:5173, sign up, and start an interview.

## How it works

- **Interview chat** — the candidate picks a role + experience level (and may
  upload a PDF resume). The server keeps the full transcript in SQLite and sends
  it to Claude on every turn (the Messages API is stateless). The AI's questions
  stream to the browser token-by-token over Server-Sent Events.
- **Completion** — the interviewer asks a fixed number of questions (default 6),
  then closes with a hidden sentinel marker the server detects (with a turn-count
  backstop), flipping the interview to `complete`.
- **Report** — a second Claude call with a strict JSON schema (structured
  outputs) evaluates the transcript: per-question scores 1–10, strengths,
  weaknesses, overall score, and a recommendation
  (`strong_hire | hire | lean_hire | no_hire`).
- **Resume** — uploaded PDFs are summarized once by Claude at interview creation;
  the summary (not the PDF) is injected into the interviewer's context.
- **Auth** — email + password (bcrypt) with a JWT in an httpOnly cookie; each
  user only sees their own interviews and reports.

## Project layout

```
server/   Express + TypeScript API (Claude calls, SQLite, auth, SSE)
client/   React + Vite frontend (chat UI, report UI)
```

The SQLite database is created automatically at `server/data/app.db` on first run.

## Roadmap ideas

- Voice mode: speech-to-text for answers, text-to-speech for questions
  (the `useInterviewTurn` hook and SSE delta stream are the integration seam).
- Multi-interviewer panel (HR + technical + hiring manager personas).
- Recruiter/admin view across candidates.
