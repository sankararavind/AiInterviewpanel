import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type InterviewDetail } from "../api/client";
import { ChatInput } from "../components/ChatInput";
import { ChatMessage } from "../components/ChatMessage";
import { VoicePanel } from "../components/VoicePanel";
import { useInterviewTurn } from "../hooks/useInterviewTurn";
import { stopSpeaking } from "../hooks/useVoice";

export function InterviewChat() {
  const { id } = useParams<{ id: string }>();
  const [interview, setInterview] = useState<InterviewDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .getInterview(id)
      .then(setInterview)
      .catch((err) =>
        setLoadError(err instanceof Error ? err.message : "Failed to load interview")
      );
  }, [id]);

  if (loadError) {
    return (
      <div className="page narrow">
        <div className="error-banner">{loadError}</div>
        <Link to="/">← Back to dashboard</Link>
      </div>
    );
  }
  if (!interview) return <div className="page-loading">Loading interview…</div>;

  return <InterviewView interview={interview} />;
}

function InterviewView({ interview }: { interview: InterviewDetail }) {
  const navigate = useNavigate();
  const turn = useInterviewTurn(
    interview.id,
    interview.messages.map((m) => ({ role: m.role, content: m.content })),
    interview.status !== "in_progress"
  );
  const [mode, setMode] = useState<"voice" | "text">("voice");
  const kickedOff = useRef(false);

  // Fresh interview with no transcript: trigger the AI's opening message once.
  useEffect(() => {
    if (
      !kickedOff.current &&
      interview.status === "in_progress" &&
      interview.messages.length === 0
    ) {
      kickedOff.current = true;
      turn.kickoff();
    }
  }, [interview, turn]);

  const switchMode = (next: "voice" | "text") => {
    if (next === "text") stopSpeaking();
    setMode(next);
  };

  return (
    <div className="page chat-page">
      <header className="page-header">
        <div>
          <h1>
            {interview.role}{" "}
            <span className="level-badge">{interview.experience_level}</span>
          </h1>
        </div>
        <div className="header-actions">
          <div className="mode-toggle">
            <button
              className={mode === "voice" ? "active" : ""}
              onClick={() => switchMode("voice")}
            >
              🎙 Voice
            </button>
            <button
              className={mode === "text" ? "active" : ""}
              onClick={() => switchMode("text")}
            >
              ⌨ Text
            </button>
          </div>
          <Link to="/">Exit</Link>
        </div>
      </header>

      {mode === "voice" ? (
        <VoicePanel
          turn={turn}
          onViewReport={() => navigate(`/interviews/${interview.id}/report`)}
        />
      ) : (
        <TextChat
          turn={turn}
          onViewReport={() => navigate(`/interviews/${interview.id}/report`)}
        />
      )}
    </div>
  );
}

function TextChat({
  turn,
  onViewReport,
}: {
  turn: ReturnType<typeof useInterviewTurn>;
  onViewReport: () => void;
}) {
  const { messages, streaming, complete, error, send } = turn;
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <>
      <div className="chat-window">
        {messages.map((m, i) => (
          <ChatMessage key={i} role={m.role} content={m.content} />
        ))}
        <div ref={bottomRef} />
      </div>

      {error && <div className="error-banner">{error}</div>}

      {complete ? (
        <div className="interview-complete">
          <p>🎉 Interview complete! Ready to see how you did?</p>
          <button className="primary-button" onClick={onViewReport}>
            View my feedback report
          </button>
        </div>
      ) : (
        <ChatInput disabled={streaming} onSend={send} />
      )}
    </>
  );
}
