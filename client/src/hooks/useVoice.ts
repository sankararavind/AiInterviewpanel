import { useCallback, useEffect, useRef, useState } from "react";

/* ----------------------------- Text-to-speech ----------------------------- */

let cachedVoice: SpeechSynthesisVoice | null = null;
let speakGeneration = 0;

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  if (!voices.length) return null;
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = english.length ? english : voices;
  // Prefer the natural-sounding female voices that ship with Edge/Windows.
  const preferred = ["Aria", "Jenny", "Sonia", "Libby", "Michelle", "Zira", "Female", "Natural"];
  for (const name of preferred) {
    const match = pool.find((v) => v.name.includes(name));
    if (match) return match;
  }
  return pool[0];
}

if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = pickVoice();
  };
}

function speakChunk(text: string): Promise<void> {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    if (!cachedVoice) cachedVoice = pickVoice();
    if (cachedVoice) utterance.voice = cachedVoice;
    utterance.rate = 1.0;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Speaks text aloud, sentence by sentence (long single utterances stall in
 * Chrome). Resolves when finished or after stopSpeaking() interrupts it.
 */
export async function speak(text: string): Promise<void> {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const generation = ++speakGeneration;
  window.speechSynthesis.cancel();
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return;
  const sentences = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [normalized];
  for (const sentence of sentences) {
    if (generation !== speakGeneration) return;
    await speakChunk(sentence.trim());
  }
}

export function stopSpeaking(): void {
  speakGeneration++;
  window.speechSynthesis?.cancel();
}

/* ---------------------------- Speech recognition --------------------------- */

export interface SpeechRecognitionState {
  supported: boolean;
  listening: boolean;
  /** Accumulated finalized transcript. */
  transcript: string;
  /** In-flight (not yet finalized) phrase. */
  interim: string;
  error: string | null;
  start: () => void;
  stop: () => void;
  reset: () => void;
}

export function useSpeechRecognition(): SpeechRecognitionState {
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const keepAliveRef = useRef(false);
  const [supported] = useState(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return;

    // Explicitly request mic access first — this reliably triggers the browser's
    // per-site allow/block prompt (SpeechRecognition alone sometimes fails
    // silently with "not-allowed" instead of prompting).
    if (!window.isSecureContext) {
      setListening(false);
      setError(
        "Voice needs a secure page. Open the app at http://localhost:5173 (not an IP address like 192.168.x.x), then try again."
      );
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("getUserMedia unavailable");
      }
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      probe.getTracks().forEach((t) => t.stop());
    } catch (e) {
      const name = (e as { name?: string })?.name ?? "Error";
      const hints: Record<string, string> = {
        NotAllowedError:
          "Microphone permission is blocked. Click the 🎤/🔒 icon at the left of the address bar → set Microphone to Allow → reload.",
        NotFoundError:
          "No microphone was detected. Plug in or connect a mic, check it's enabled in Windows Sound settings, then try again.",
        NotReadableError:
          "Your microphone is busy — another app (e.g. Zoom, Teams) may be using it. Close that app, then try again.",
        SecurityError:
          "The browser blocked mic access for this page. Open the app at http://localhost:5173 and allow the microphone.",
        AbortError: "The microphone could not start. Try again, or replug the mic.",
      };
      setListening(false);
      setError(
        (hints[name] ?? "The microphone could not start.") + ` (${name})`
      );
      return;
    }

    // Tear down any previous instance before starting fresh.
    keepAliveRef.current = false;
    recognitionRef.current?.abort();

    const recognition = new Ctor();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interimText += result[0].transcript;
      }
      if (finalText) {
        setTranscript((prev) => (prev + " " + finalText).replace(/\s+/g, " ").trim());
      }
      setInterim(interimText);
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return; // superseded instance
      // The browser stops recognition after silence or ~60s; keep the mic
      // open until the user explicitly stops.
      if (keepAliveRef.current) {
        try {
          recognition.start();
        } catch {
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        keepAliveRef.current = false;
        setListening(false);
        setError(
          "Microphone access is blocked for this site. Click the 🎤 or 🔒 icon at the left of the address bar, set Microphone to “Allow”, then reload the page and try again."
        );
      }
      // "no-speech" / "aborted" are routine — onend handles restart.
    };

    recognitionRef.current = recognition;
    keepAliveRef.current = true;
    setError(null);
    setInterim("");
    recognition.start();
    setListening(true);
  }, []);

  const stop = useCallback(() => {
    keepAliveRef.current = false;
    recognitionRef.current?.stop();
    setInterim("");
    setListening(false);
  }, []);

  const reset = useCallback(() => {
    setTranscript("");
    setInterim("");
  }, []);

  useEffect(
    () => () => {
      keepAliveRef.current = false;
      recognitionRef.current?.abort();
    },
    []
  );

  return { supported, listening, transcript, interim, error, start, stop, reset };
}
