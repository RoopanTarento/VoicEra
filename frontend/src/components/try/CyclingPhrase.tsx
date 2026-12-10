"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CYCLING_PHRASES } from "@/lib/landing-prompts";

const REDUCE = "(prefers-reduced-motion: reduce)";

function subscribeMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** The visitor asked for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

/** The headline's job phrase, in a deep-to-light blue gradient: it rolls in
 * every 2.2 s (``onTick`` each time) and stops on ``pinned`` once the visitor
 * picks a job. Screen readers get one steady sentence instead of the changing
 * words. */
export function CyclingPhrase({ pinned, onTick }: { pinned: string | null; onTick?: () => void }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (pinned || reduce) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % CYCLING_PHRASES.length);
      onTick?.();
    }, 2200);
    return () => window.clearInterval(timer);
  }, [pinned, reduce, onTick]);

  const phrase = pinned ?? CYCLING_PHRASES[index];
  return (
    <>
      <span className="sr-only">{pinned ?? "answers questions, sends reminders and more"}</span>
      <span
        aria-hidden="true"
        key={phrase}
        className="v-word-in inline-block bg-[linear-gradient(90deg,#1740c4,#1f4ee8_40%,#6f8dff)] bg-clip-text pb-[.08em] text-transparent"
      >
        {phrase}
      </span>
    </>
  );
}
