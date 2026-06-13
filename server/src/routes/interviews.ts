import { Router } from "express";
import multer from "multer";
import { requireUser } from "../middleware/auth.js";
import {
  createInterview,
  getInterview,
  getVisibleMessages,
  listInterviews,
  streamTurn,
} from "../services/interviewService.js";
import { generateReport, getReport } from "../services/reportService.js";
import { isPdf, summarizeResume } from "../services/resumeService.js";
import { sseInit, sseSend } from "../utils/sse.js";

export const interviewsRouter = Router();
interviewsRouter.use(requireUser);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const VALID_LEVELS = new Set(["junior", "mid", "senior"]);

// Create an interview (multipart: role, experience_level, optional resume PDF)
interviewsRouter.post("/", upload.single("resume"), async (req, res, next) => {
  try {
    const role = String(req.body?.role ?? "").trim();
    const level = String(req.body?.experience_level ?? "").trim();
    if (!role || role.length > 100) {
      res.status(400).json({ error: "A job role is required." });
      return;
    }
    if (!VALID_LEVELS.has(level)) {
      res.status(400).json({ error: "experience_level must be junior, mid, or senior." });
      return;
    }

    let resumeSummary: string | null = null;
    if (req.file) {
      if (req.file.mimetype !== "application/pdf" || !isPdf(req.file.buffer)) {
        res.status(400).json({ error: "Resume must be a valid PDF file." });
        return;
      }
      resumeSummary = await summarizeResume(req.file.buffer);
    }

    const interview = createInterview({
      userId: req.userId!,
      role,
      experienceLevel: level,
      resumeSummary,
    });
    res.status(201).json(interview);
  } catch (err) {
    next(err);
  }
});

// History list
interviewsRouter.get("/", (req, res) => {
  res.json(listInterviews(req.userId!));
});

// Detail + visible transcript
interviewsRouter.get("/:id", (req, res) => {
  const interview = getInterview(req.params.id, req.userId!);
  if (!interview) {
    res.status(404).json({ error: "Interview not found." });
    return;
  }
  res.json({ ...interview, messages: getVisibleMessages(interview.id) });
});

// One interview turn — SSE response.
interviewsRouter.post("/:id/messages", async (req, res) => {
  const interview = getInterview(req.params.id, req.userId!);
  if (!interview) {
    res.status(404).json({ error: "Interview not found." });
    return;
  }
  if (interview.status !== "in_progress") {
    res.status(409).json({ error: "This interview is already complete." });
    return;
  }

  sseInit(res);
  try {
    await streamTurn(interview, req.body?.content, res);
  } catch (err) {
    // Headers already sent — report over the stream, never via the JSON handler.
    console.error("Stream turn failed:", err);
    sseSend(res, {
      type: "error",
      message: "The AI interviewer hit an error. Please send your message again.",
    });
    res.end();
  }
});

// Generate report (idempotent)
interviewsRouter.post("/:id/report", async (req, res, next) => {
  try {
    const interview = getInterview(req.params.id, req.userId!);
    if (!interview) {
      res.status(404).json({ error: "Interview not found." });
      return;
    }
    if (interview.status === "in_progress") {
      res.status(409).json({ error: "The interview is not finished yet." });
      return;
    }
    const report = await generateReport(interview);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

// Fetch persisted report
interviewsRouter.get("/:id/report", (req, res) => {
  const interview = getInterview(req.params.id, req.userId!);
  if (!interview) {
    res.status(404).json({ error: "Interview not found." });
    return;
  }
  const report = getReport(interview.id);
  if (!report) {
    res.status(404).json({ error: "No report has been generated for this interview." });
    return;
  }
  res.json(JSON.parse(report.report_json));
});
