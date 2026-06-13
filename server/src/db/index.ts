import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

fs.mkdirSync(config.dataDir, { recursive: true });

export const db = new Database(path.join(config.dataDir, "app.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf-8");
db.exec(schema);

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface InterviewRow {
  id: string;
  user_id: number;
  role: string;
  experience_level: string;
  question_count: number;
  resume_summary: string | null;
  status: "in_progress" | "complete" | "reported";
  created_at: string;
  completed_at: string | null;
}

export interface MessageRow {
  id: number;
  interview_id: string;
  role: "user" | "assistant";
  content: string;
  hidden: number;
  created_at: string;
}

export interface ReportRow {
  id: number;
  interview_id: string;
  report_json: string;
  overall_score: number;
  recommendation: string;
  created_at: string;
}
