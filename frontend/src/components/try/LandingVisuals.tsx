"use client";

import { useEffect, useId, useRef } from "react";
import { useReducedMotion } from "@/components/try/CyclingPhrase";

/** The hero's single line: a thin blue line across the page, fading at both
 * ends, that hums like a voice and lifts each time ``pulse`` changes (a new
 * phrase, a language, the arrow). A small light travels along it. Still for
 * visitors who ask for less motion. */
export function HeroLine({ pulse, strength = 1 }: { pulse: number; strength?: number }) {
  const reduce = useReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const energy = useRef(0);
  const id = useId().replace(/:/g, "");

  useEffect(() => {
    energy.current = Math.max(energy.current, Math.min(2, 0.7 * strength));
  }, [pulse, strength]);

  useEffect(() => {
    const path = pathRef.current;
    const dot = dotRef.current;
    if (!path || !dot) return;
    const W = 1200;
    const MID = 60;
    const y = (x: number, t: number, a: number) => {
      const env = Math.pow(Math.sin((Math.PI * x) / W), 1.4);
      return MID + env * a * (Math.sin(x / 62 - t * 3.1) * 0.65 + Math.sin(x / 27 + t * 1.6) * 0.35);
    };
    if (reduce) {
      path.setAttribute("d", `M0 ${MID} L${W} ${MID}`);
      dot.setAttribute("opacity", "0");
      return;
    }
    let frame = 0;
    let pos = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      energy.current *= 0.975;
      const a = 6 + 30 * energy.current;
      let d = "";
      for (let x = 0; x <= W; x += 8) d += `${x ? " L" : "M"}${x} ${y(x, t, a).toFixed(1)}`;
      path.setAttribute("d", d);
      pos = (pos + 2.6 + 7 * energy.current) % (W + 120);
      const px = pos - 60;
      dot.setAttribute("cx", px.toFixed(1));
      dot.setAttribute("cy", y(Math.max(0, Math.min(W, px)), t, a).toFixed(1));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reduce]);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 120"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-1/2 h-[120px] w-full -translate-y-1/2"
    >
      <defs>
        <linearGradient id={`${id}-line`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#1f4ee8" stopOpacity="0" />
          <stop offset=".18" stopColor="#8fa8ff" />
          <stop offset=".5" stopColor="#1f4ee8" />
          <stop offset=".82" stopColor="#8fa8ff" />
          <stop offset="1" stopColor="#1f4ee8" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-dot`}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".35" stopColor="#8fa8ff" />
          <stop offset="1" stopColor="#1f4ee8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        ref={pathRef}
        d="M0 60 L1200 60"
        fill="none"
        stroke={`url(#${id}-line)`}
        strokeWidth="1.8"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle ref={dotRef} r="10" cx="-60" cy="60" fill={`url(#${id}-dot)`} />
    </svg>
  );
}

type GlyphJob = "ANSWER" | "INFORM" | "GUIDE" | "REMIND" | "COLLECT" | "RESOLVE";

const W = 200;
const H = 62;
const M = 31;

/** The line's shape for each job: a conversation, a message going out, steps,
 * regular pulses, questions with pauses, and a jagged line that settles. */
function glyphPath(job: GlyphJob, t: number): string {
  let d = "";
  for (let x = 8; x <= W - 8; x += 3) {
    const u = (x - 8) / (W - 16);
    let y = M;
    if (job === "ANSWER") y = M + 9 * Math.sin(u * Math.PI * 4 - t * 2.4) * (u < 0.5 ? 1 : 0.55);
    else if (job === "INFORM")
      y =
        M - 17 * Math.exp(-Math.pow((u - 0.42) * 7, 2)) * (0.8 + 0.2 * Math.sin(t * 3)) + 3 * Math.sin(u * 30 - t * 4) * Math.exp(-Math.pow((u - 0.42) * 5, 2));
    else if (job === "GUIDE") y = M + 12 - Math.floor(u * 4.999) * 7 + 1.5 * Math.sin(t * 2 + u * 9);
    else if (job === "REMIND") {
      const k = (u * 3) % 1;
      y = M - (k < 0.12 ? 14 * Math.sin((k / 0.12) * Math.PI) * (0.85 + 0.15 * Math.sin(t * 3)) : 0);
    } else if (job === "COLLECT") y = M + 5 * Math.sin(u * Math.PI * 10 - t * 2) * ((u * 5) % 1 < 0.55 ? 1 : 0.15);
    else y = M + 14 * (1 - u) * Math.sin(u * 48 - t * 3) * (0.6 + 0.4 * Math.sin(t)) + 1.2 * Math.sin(u * 8);
    d += `${d ? " L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/** A template card's header: a soft blue gradient with one moving line drawn
 * in the shape of the template's job (instead of an icon). Solid blue with a
 * white line when the card is picked. */
export function TemplateGlyph({ job, on }: { job: string; on: boolean }) {
  const reduce = useReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const shape = (["ANSWER", "INFORM", "GUIDE", "REMIND", "COLLECT", "RESOLVE"] as const).includes(job as GlyphJob) ? (job as GlyphJob) : "ANSWER";

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    if (reduce) {
      path.setAttribute("d", glyphPath(shape, 0));
      return;
    }
    let frame = 0;
    const start = performance.now() - Math.random() * 3000;
    const draw = (now: number) => {
      path.setAttribute("d", glyphPath(shape, (now - start) / 1000));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [shape, reduce]);

  return (
    <span
      aria-hidden="true"
      className={`relative block h-[64px] w-full transition-colors ${
        on
          ? "bg-[radial-gradient(120%_140%_at_0%_0%,#3f6bee_0%,#1f4ee8_55%,#1740c4_100%)]"
          : "bg-[radial-gradient(120%_140%_at_0%_0%,#eef1fe_0%,#dde4fc_45%,#c9d6ff_100%)]"
      }`}
    >
      <span className={`absolute right-3 top-2 font-mono text-[10px] font-semibold tracking-[.14em] ${on ? "text-v-blue-soft" : "text-v-accent-deep"}`}>
        {job}
      </span>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path
          ref={pathRef}
          d={glyphPath(shape, 0)}
          fill="none"
          stroke={on ? "#ffffff" : "#1f4ee8"}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}
