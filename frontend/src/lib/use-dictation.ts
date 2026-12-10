"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* The browser's own speech recognition (Chrome, Edge, Safari). Not in every
 * TypeScript DOM library yet, so only the parts used here are typed. */
interface RecognitionResult {
  0: { transcript: string };
}
interface RecognitionEvent {
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noSubscribe = () => () => {};

function messageFor(error: string): string {
  if (error === "not-allowed" || error === "service-not-allowed") return "Allow the microphone to speak your prompt.";
  if (error === "no-speech") return "Didn't hear anything. Try again.";
  if (error === "aborted") return "";
  return "Couldn't hear that. Try typing instead.";
}

/** Speak into a text box. ``onText`` gets everything heard so far in this
 * session (it grows as the visitor speaks). Unsupported browsers get
 * ``supported: false`` and no mic button. */
export function useDictation(onText: (text: string) => void) {
  const supported = useSyncExternalStore(
    noSubscribe,
    () => recognitionCtor() !== null,
    () => false,
  );
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<Recognition | null>(null);
  const latest = useRef(onText);

  useEffect(() => {
    latest.current = onText;
  });

  const stop = useCallback(() => current.current?.stop(), []);

  const start = useCallback((lang: string) => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    current.current?.abort();
    const r = new Ctor();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      latest.current(text.trim());
    };
    r.onerror = (e) => setError(messageFor(e.error));
    r.onend = () => {
      setListening(false);
      if (current.current === r) current.current = null;
    };
    current.current = r;
    setError("");
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
      current.current = null;
    }
  }, []);

  useEffect(() => () => current.current?.abort(), []);

  return { supported, listening, error, start, stop };
}
