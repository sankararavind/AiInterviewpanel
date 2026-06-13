import cookieParser from "cookie-parser";
import express from "express";
import { config } from "./config.js";
import "./db/index.js"; // initializes the database + schema
import { errorHandler } from "./middleware/errors.js";
import { authRouter } from "./routes/auth.js";
import { interviewsRouter } from "./routes/interviews.js";

const app = express();

app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRouter);
app.use("/api/interviews", interviewsRouter);

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`AI Interview server listening on http://localhost:${config.port}`);
});
