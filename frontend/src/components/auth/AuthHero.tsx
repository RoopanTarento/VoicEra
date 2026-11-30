"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { LogoMark } from "@/components/ui/VoicEraMark";

interface Slide {
  eyebrow: string;
  title: string;
  line: string;
}

/** What the sandbox gives, a line at a time. Figures mirror the server's
 * sandbox defaults (see lib/sandbox-features.ts). */
const SLIDES: Slide[] = [
  { eyebrow: "The sandbox", title: "Build a voice agent in a minute.", line: "Pick a ready-made package, answer four questions, talk to it." },
  { eyebrow: "Languages", title: "22+ languages, one fixed stack.", line: "Every scheduled Indian language, from listening to speaking." },
  { eyebrow: "Free to test", title: "250 test minutes a day.", line: "Up to 10 calls at once, for your whole organisation." },
  { eyebrow: "On your phone", title: "Your agent calls you.", line: "Take test calls on your own phone, then give it a number." },
  { eyebrow: "Knowledge", title: "Answers it can stand behind.", line: "Verified cards for each department, plus your own English PDFs." },
];

const EVERY_MS = 5200;

/** Left half of sign-in and sign-up: a quiet carousel of what the sandbox
 * includes. Pauses on hover or focus; the dots move between slides. */
export function AuthHero() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), EVERY_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  const slide = SLIDES[index];

  return (
    <div
      className="relative flex min-h-[340px] flex-col justify-between gap-10 overflow-hidden bg-[linear-gradient(152deg,#14121a_0%,#1e40af_58%,#3b82f6_100%)] bg-[length:220%_220%] px-6 py-8 text-white animate-v-grad sm:px-10 sm:py-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="pointer-events-none absolute -right-[280px] -top-[220px] h-[720px] w-[720px] animate-v-drift rounded-full bg-[radial-gradient(circle,rgba(59,130,246,.42)_0%,rgba(59,130,246,0)_68%)]" />
      <span className="pointer-events-none absolute -bottom-[240px] -left-[200px] h-[560px] w-[560px] animate-v-drift-rev rounded-full bg-[radial-gradient(circle,rgba(20,18,26,.62)_0%,rgba(20,18,26,0)_70%)]" />

      <Link href="/" className="relative inline-flex w-fit items-center gap-3 text-white" aria-label="VoicEra home">
        <LogoMark size={42} />
        <span className="text-[23px] font-semibold tracking-tight">VoicEra</span>
      </Link>

      <section className="relative flex min-w-0 max-w-[30ch] flex-col gap-6" aria-roledescription="carousel" aria-label="What the sandbox includes">
        <div key={index} className={`flex flex-col gap-3 ${reduceMotion ? "" : "animate-v-turn-in"}`} aria-live={paused ? "polite" : "off"}>
          <span className="flex items-center gap-2.5">
            <span className="h-[7px] w-[7px] animate-v-live rounded-full bg-white" />
            <span className="font-mono text-[10.5px] uppercase tracking-[.16em] text-white/65">{slide.eyebrow}</span>
          </span>
          <h1 className="m-0 text-[clamp(30px,3.4vw,50px)] font-semibold leading-[1.05] tracking-tight text-balance">{slide.title}</h1>
          <p className="m-0 text-[16px] font-light leading-snug text-white/72">{slide.line}</p>
        </div>
        <div className="flex items-center gap-2" role="tablist" aria-label="Slides">
          {SLIDES.map((s, i) => (
            <button
              key={s.eyebrow}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`${i + 1} of ${SLIDES.length}: ${s.eyebrow}`}
              onClick={() => setIndex(i)}
              className="flex h-6 items-center"
            >
              <span className={`block h-1 rounded-full transition-all duration-300 ${i === index ? "w-7 bg-white" : "w-2.5 bg-white/40 hover:bg-white/70"}`} />
            </button>
          ))}
        </div>
      </section>

      <div className="relative flex flex-wrap items-center gap-5 text-xs font-light">
        {[
          { label: "Docs", href: "https://voicera.mintlify.app/docs/guides" },
          { label: "Privacy", href: "/privacy" },
          { label: "Terms", href: "/terms" },
        ].map((l) => (
          <a
            key={l.label}
            href={l.href}
            {...(l.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
            className="text-white/72 hover:text-white"
          >
            {l.label}
          </a>
        ))}
      </div>
    </div>
  );
}
