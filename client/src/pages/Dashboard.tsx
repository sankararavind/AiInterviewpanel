import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type InterviewSummary } from "../api/client";
import { useAuth } from "../context/AuthContext";

const STATUS_LABEL: Record<string, string> = {
  in_progress: "In progress",
  complete: "Awaiting report",
  reported: "Report ready",
};

const REC_LABEL: Record<string, string> = {
  strong_hire: "Strong hire",
  hire: "Hire",
  lean_hire: "Lean hire",
  no_hire: "No hire",
};

export function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [interviews, setInterviews] = useState<InterviewSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listInterviews()
      .then(setInterviews)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }, []);

  return (
    <div className="page">
      <header className="page-header">
        <h1>My interviews</h1>
        <div className="header-actions">
          <span className="user-email">{user?.email}</span>
          <button
            onClick={async () => {
              await logout();
              navigate("/login");
            }}
          >
            Log out
          </button>
        </div>
      </header>

      <Link className="primary-button" to="/interviews/new">
        + Start a new interview
      </Link>

      {error && <div className="error-banner">{error}</div>}
      {!interviews && !error && <p>Loading…</p>}
      {interviews && interviews.length === 0 && (
        <p className="empty-state">
          No interviews yet. Start your first practice interview above!
        </p>
      )}

      {interviews && interviews.length > 0 && (
        <table className="history-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Level</th>
              <th>Date</th>
              <th>Status</th>
              <th>Score</th>
              <th>Result</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {interviews.map((iv) => (
              <tr key={iv.id}>
                <td>{iv.role}</td>
                <td>{iv.experience_level}</td>
                <td>{new Date(iv.created_at + "Z").toLocaleDateString()}</td>
                <td>{STATUS_LABEL[iv.status] ?? iv.status}</td>
                <td>{iv.overall_score != null ? `${iv.overall_score}/10` : "—"}</td>
                <td>{iv.recommendation ? REC_LABEL[iv.recommendation] : "—"}</td>
                <td>
                  {iv.status === "in_progress" ? (
                    <Link to={`/interviews/${iv.id}`}>Continue</Link>
                  ) : iv.status === "reported" ? (
                    <Link to={`/interviews/${iv.id}/report`}>View report</Link>
                  ) : (
                    <Link to={`/interviews/${iv.id}`}>View</Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
