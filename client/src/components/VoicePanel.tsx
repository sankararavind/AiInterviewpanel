import { useEffect, useRef, useState } from "react";
import type { useInterviewTurn } from "../hooks/useInterviewTurn";
import { speak, stopSpeaking, useSpeechRecognition } from "../hooks/useVoice";
import { AvatarFace } from "./AvatarFace";

type Turn = ReturnType<typeof useInterviewTurn>;
type Phase = "idle" | "thinking" | "speaking" | "listening" | "done";

const STATUS_LABEL: Record<Phase, string> = {
  idle: "Ready when you are",
  thinking: "Maya is thinking…",
  speaking: "Maya is speaking…",
  listening: "Listening — speak your answer",
  done: "Interview complete",
};

export function VoicePanel({
  turn,
  onViewReport,
}: {
  turn: Turn;
  onViewReport: () => void;
}) {
  const { messages, streaming, complete, error, send } = turn;
  const mic = useSpeechRecognition();
  const [phase, setPhase] = useState<Phase>(complete ? "done" : "idle");
  const [muted, setMuted] = useState(false);
  const [answer, setAnswer] = useState("");
  // Don't re-speak history when resuming an interview after a reload.
  const lastSpokenRef = useRef(messages.length - 1);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const subtitle = lastAssistant?.content ?? "";

  const beginListening = () => {
    stopSpeaking();
    mic.reset();
    setAnswer("");
    mic.start();
    setPhase("listening");
  };

  useEffect(() => {
    if (streaming) setPhase("thinking");
  }, [streaming]);

  // When a new assistant message finishes streaming: speak it, then open the mic.
  useEffect(() => {
    if (streaming) return;
    const lastIndex = messages.length - 1;
    if (lastIndex < 0) return;
    const last = messages[lastIndex];
    if (last.role !== "assistant" || !last.content || lastIndex <= lastSpokenRef.current) {
      return;
    }
    lastSpokenRef.current = lastIndex;

    let active = true;
    setPhase("speaking");
    const speaking = mutedRef.current ? Promise.resolve() : speak(last.content);
    speaking.then(() => {
      if (!active) return;
      if (complete) {
        setPhase("done");
      } else if (mic.supported) {
        mic.reset();
        setAnswer("");
        mic.start();
        setPhase("listening");
      } else {
        setPhase("idle");
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streaming, messages, complete]);

  // Mirror recognized speech into the (editable-when-paused) answer box.
  useEffect(() => {
    if (mic.transcript) setAnswer(mic.transcript);
  }, [mic.transcript]);

  // If the mic errors (e.g. permission not yet granted), fall back to idle so
  // the "Start answering" button is shown for a clean retry — don't leave the
  // status stuck on "Listening".
  useEffect(() => {
    if (mic.error && !complete) setPhase("idle");
  }, [mic.error, complete]);

  useEffect(() => () => stopSpeaking(), []);

  const submit = () => {
    mic.stop();
    stopSpeaking();
    const text = answer.trim();
    if (!text) return;
    setAnswer("");
    mic.reset();
    setPhase("thinking");
    send(text);
  };

  const showTranscript =
    phase === "listening" || (phase === "idle" && (answer || mic.interim));

  return (
    <div className="voice-panel">
      <div className="video-tile">
        <AvatarFace phase={phase} />
        <div className="tile-name">
          <span className={`tile-dot ${phase}`} />
          Maya · HR Interviewer
        </div>
        <div className="tile-live">● LIVE</div>
      </div>
      <div className="voice-status">{STATUS_LABEL[phase]}</div>

      {subtitle && phase !== "done" && <div className="voice-subtitle">{subtitle}</div>}

      {error && <div className="error-banner">{error}</div>}
      {mic.error && <div className="error-banner">{mic.error}</div>}
      {!mic.supported && (
        <div className="error-banner">
          Voice answers need Chrome or Edge (this browser has no speech
          recognition). You can still hear Maya — or switch to ⌨ Text mode above.
        </div>
      )}

      {phase === "done" ? (
        <div className="interview-complete">
          <p>🎉 Interview complete! Ready to see how you did?</p>
          <button className="primary-button" onClick={onViewReport}>
            View my feedback report
          </button>
        </div>
      ) : (
        <div className="voice-controls">
          {showTranscript && (
            <>
              <textarea
                className="voice-transcript"
                value={mic.listening ? `${answer}${mic.interim ? " " + mic.interim : ""}` : answer}
                readOnly={mic.listening}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Your answer will appear here as you speak…"
                rows={4}
              />
              <div className="voice-buttons">
                {mic.listening ? (
                  <button onClick={mic.stop}>⏸ Pause mic</button>
                ) : (
                  <button onClick={() => { stopSpeaking(); mic.start(); setPhase("listening"); }}>
                    🎙 Resume mic
                  </button>
                )}
                <button
                  onClick={() => {
                    setAnswer("");
                    mic.reset();
                  }}
                >
                  Clear
                </button>
                <button
                  className="primary-button"
                  onClick={submit}
                  disabled={!answer.trim()}
                >
                  ✅ Submit answer
                </button>
              </div>
              <p className="hint">
                Pause the mic to edit your answer before submitting.
              </p>
            </>
          )}

          {phase === "idle" && !answer && !mic.interim && (
            <button
              className="primary-button"
              onClick={beginListening}
              disabled={!mic.supported}
            >
              🎙 Start answering
            </button>
          )}

          {phase === "speaking" && (
            <button onClick={() => stopSpeaking()}>⏭ Skip voice</button>
          )}

          <label className="mute-toggle">
            <input
              type="checkbox"
              checked={muted}
              onChange={(e) => {
                setMuted(e.target.checked);
                if (e.target.checked) stopSpeaking();
              }}
            />
            Mute Maya's voice
          </label>
        </div>
      )}
    </div>
  );
}
