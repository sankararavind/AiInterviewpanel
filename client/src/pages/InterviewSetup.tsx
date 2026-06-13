import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";

const SUGGESTED_ROLES = [
  "Frontend Developer",
  "Backend Engineer",
  "Full Stack Developer",
  "Data Analyst",
  "Data Scientist",
  "DevOps Engineer",
  "Mobile Developer",
  "QA Engineer",
  "Product Manager",
  "UI/UX Designer",
];

export function InterviewSetup() {
  const navigate = useNavigate();
  const [role, setRole] = useState(SUGGESTED_ROLES[0]);
  const [customRole, setCustomRole] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [level, setLevel] = useState("mid");
  const [resume, setResume] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const chosenRole = (useCustom ? customRole : role).trim();
    if (!chosenRole) {
      setError("Please choose or enter a job role.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append("role", chosenRole);
      form.append("experience_level", level);
      if (resume) form.append("resume", resume);
      const interview = await api.createInterview(form);
      navigate(`/interviews/${interview.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create interview");
      setBusy(false);
    }
  };

  return (
    <div className="page narrow">
      <header className="page-header">
        <h1>New interview</h1>
        <Link to="/">← Back</Link>
      </header>

      <form className="setup-form" onSubmit={submit}>
        {error && <div className="error-banner">{error}</div>}

        <fieldset>
          <legend>Job role</legend>
          <select
            value={useCustom ? "__custom" : role}
            onChange={(e) => {
              if (e.target.value === "__custom") {
                setUseCustom(true);
              } else {
                setUseCustom(false);
                setRole(e.target.value);
              }
            }}
          >
            {SUGGESTED_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
            <option value="__custom">Other (type your own)…</option>
          </select>
          {useCustom && (
            <input
              type="text"
              placeholder="e.g. Embedded Systems Engineer"
              value={customRole}
              onChange={(e) => setCustomRole(e.target.value)}
              maxLength={100}
              autoFocus
            />
          )}
        </fieldset>

        <fieldset>
          <legend>Experience level</legend>
          {(["junior", "mid", "senior"] as const).map((l) => (
            <label key={l} className="radio-label">
              <input
                type="radio"
                name="level"
                value={l}
                checked={level === l}
                onChange={() => setLevel(l)}
              />
              {l === "mid" ? "Mid-level" : l[0].toUpperCase() + l.slice(1)}
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Resume (optional, PDF up to 5 MB)</legend>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setResume(e.target.files?.[0] ?? null)}
          />
          <p className="hint">
            If you upload a resume, the interviewer will ask questions grounded in
            your actual experience.
          </p>
        </fieldset>

        <button className="primary-button" type="submit" disabled={busy}>
          {busy
            ? resume
              ? "Reading your resume…"
              : "Setting up…"
            : "Start interview"}
        </button>
      </form>
    </div>
  );
}
