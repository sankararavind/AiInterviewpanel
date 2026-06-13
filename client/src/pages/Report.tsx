import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type Report as ReportData } from "../api/client";
import { ReportCard } from "../components/ReportCard";
import { ScoreBar } from "../components/ScoreBar";

const REC_LABEL: Record<ReportData["recommendation"], string> = {
  strong_hire: "Strong Hire",
  hire: "Hire",
  lean_hire: "Lean Hire",
  no_hire: "No Hire",
};

export function Report() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<ReportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(true);

  useEffect(() => {
    if (!id) return;
    // POST is idempotent: generates on first call, returns the stored report after.
    api
      .generateReport(id)
      .then(setReport)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load the report")
      )
      .finally(() => setGenerating(false));
  }, [id]);

  if (generating) {
    return (
      <div className="page-loading">
        <p>Evaluating your interview… this can take a minute.</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="page narrow">
        <div className="error-banner">{error ?? "Report unavailable."}</div>
        <Link to="/">← Back to dashboard</Link>
      </div>
    );
  }

  return (
    <div className="page narrow">
      <header className="page-header">
        <h1>Interview report</h1>
        <Link to="/">← Back to dashboard</Link>
      </header>

      <section className="report-summary">
        <div className={`recommendation ${report.recommendation}`}>
          {REC_LABEL[report.recommendation]}
        </div>
        <h2>Overall score</h2>
        <ScoreBar score={report.overall_score} />
        <p>{report.summary}</p>
      </section>

      <section className="report-lists">
        <div>
          <h2>💪 Strengths</h2>
          <ul>
            {report.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2>🔧 Areas to improve</h2>
          <ul>
            {report.weaknesses.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2>Question-by-question feedback</h2>
        {report.questions.map((q, i) => (
          <ReportCard key={i} item={q} index={i} />
        ))}
      </section>
    </div>
  );
}
