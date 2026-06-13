import { useCallback, useRef, useState } from "react";
import { streamTurn } from "../api/client";

export interface ChatMessageItem {
  role: "user" | "assistant";
  content: string;
}

/**
 * Owns the message list and the streaming turn lifecycle for one interview.
 * This hook is the seam where voice plugs in later: speech-to-text produces the
 * same `send(content)` call, and text-to-speech can consume the streamed deltas.
 */
export function useInterviewTurn(
  interviewId: string,
  initialMessages: ChatMessageItem[],
  initiallyComplete: boolean
) {
  const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages);
  const [streaming, setStreaming] = useState(false);
  const [complete, setComplete] = useState(initiallyComplete);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  const runTurn = useCallback(
    async (content: string | null) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setError(null);
      setStreaming(true);

      if (content !== null) {
        setMessages((prev) => [...prev, { role: "user", content }]);
      }
      // Placeholder assistant message that the deltas append into.
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      try {
        await streamTurn(interviewId, content, (event) => {
          if (event.type === "delta" && event.text) {
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              next[next.length - 1] = {
                ...last,
                content: last.content + event.text,
              };
              return next;
            });
          } else if (event.type === "done") {
            if (event.interviewComplete) setComplete(true);
          } else if (event.type === "error") {
            setError(event.message ?? "Something went wrong.");
          }
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
        // Drop the empty placeholder if nothing streamed.
        setMessages((prev) =>
          prev.length && prev[prev.length - 1].content === ""
            ? prev.slice(0, -1)
            : prev
        );
      } finally {
        setStreaming(false);
        busyRef.current = false;
      }
    },
    [interviewId]
  );

  const send = useCallback((content: string) => runTurn(content), [runTurn]);
  const kickoff = useCallback(() => runTurn(null), [runTurn]);

  return { messages, streaming, complete, error, send, kickoff };
}
