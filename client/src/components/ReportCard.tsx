import type { ReportQuestion } from "../api/client";
import { ScoreBar } from "./ScoreBar";

export function ReportCard({ item, index }: { item: ReportQuestion; index: number }) {
  return (
    <div className="report-card">
      <h3>
        Q{index + 1}. {item.question}
      </h3>
      <ScoreBar score={item.score} />
      <p className="answer-summary">
        <strong>Your answer:</strong> {item.answer_summary}
      </p>
      <p className="feedback">
        <strong>Feedback:</strong> {item.feedback}
      </p>
    </div>
  );
}
