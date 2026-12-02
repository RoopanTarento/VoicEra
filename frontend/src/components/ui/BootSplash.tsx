"use client";

import { useEffect, useState } from "react";
import { BrandPreloader } from "@/components/ui/BrandPreloader";

const MIN_MS = 650;
const FADE_MS = 300;

/** The preloader on every full page load (a refresh or a first visit): it is
 * in the server HTML, so it shows before any script runs, and fades once the
 * page has hydrated. Client-side navigation never shows it again. Pages that
 * still load data afterwards show the same preloader until they're ready, so
 * the hand-over is seamless. */
export function BootSplash() {
  const [phase, setPhase] = useState<"on" | "leaving" | "gone">("on");

  useEffect(() => {
    const shown = performance.now();
    const wait = Math.max(0, MIN_MS - shown);
    const leave = window.setTimeout(() => setPhase("leaving"), wait);
    const gone = window.setTimeout(() => setPhase("gone"), wait + FADE_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(gone);
    };
  }, []);

  if (phase === "gone") return null;
  return <BrandPreloader leaving={phase === "leaving"} />;
}
