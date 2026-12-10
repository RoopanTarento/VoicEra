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

/** The headline's job phrase: it rolls in every 2.2 s, with a small voice
 * wave beside it, and stops on ``pinned`` once the visitor picks a job.
 * Screen readers get one steady sentence instead of the changing words. */
export function CyclingPhrase({ pinned }: { pinned: string | null }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (pinned || reduce) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % CYCLING_PHRASES.length), 2200);
    return () => window.clearInterval(timer);
  }, [pinned, reduce]);

  const phrase = pinned ?? CYCLING_PHRASES[index];
  return (
    <>
      <span className="sr-only">{pinned ?? "answers questions, sends reminders and more"}</span>
      <span aria-hidden="true" className="inline-flex max-w-full items-center gap-3 rounded-[16px] bg-v-pale px-4 py-1 text-v-accent sm:rounded-[22px] sm:px-6">
        <span key={phrase} className="v-word-in">
          {phrase}
        </span>
        <span className="v-wave flex h-[.5em] shrink-0 items-center gap-[3px]">
          <i className="h-full" />
          <i className="h-full" />
          <i className="h-full" />
          <i className="h-full" />
        </span>
      </span>
    </>
  );
}
