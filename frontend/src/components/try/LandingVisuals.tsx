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

type SceneJob = "ANSWER" | "INFORM" | "GUIDE" | "REMIND" | "COLLECT" | "RESOLVE";

/** The two blues each scene is drawn in. ``paper`` shapes (a phone, a page)
 * stay white; ``solo`` shapes stand on the card's background and swap with it
 * when the card is picked, so the drawing reads on both. */
interface SceneInk {
  paper: string;
  ink: string;
  soft: string;
  solo: string;
  soloInk: string;
}

const INK_OFF: SceneInk = { paper: "#ffffff", ink: "#1f4ee8", soft: "#dde4fc", solo: "#1f4ee8", soloInk: "#ffffff" };
const INK_ON: SceneInk = { paper: "#ffffff", ink: "#1f4ee8", soft: "#dde4fc", solo: "#ffffff", soloInk: "#1f4ee8" };

/** One small scene per job, in a 104 × 68 frame. */
function Scene({ job, c }: { job: SceneJob; c: SceneInk }) {
  switch (job) {
    case "ANSWER": // a phone, and the answer in a speech bubble
      return (
        <>
          <rect x="18" y="10" width="30" height="48" rx="6" fill={c.paper} />
          <rect x="23" y="17" width="20" height="29" rx="2" fill={c.soft} />
          <circle cx="33" cy="52" r="2" fill={c.ink} />
          <path d="M54 14h32a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H66l-8 7v-7h-4a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z" fill={c.solo} />
          <path d="M62 23h22M62 29h14" stroke={c.soloInk} strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case "INFORM": // a megaphone, and the message going out
      return (
        <>
          <path d="M20 27h9l25-13v40L29 41h-9a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z" fill={c.solo} />
          <rect x="24" y="41" width="9" height="14" rx="3.5" fill={c.soft} />
          <rect x="52" y="13" width="6" height="42" rx="3" fill={c.paper} />
          <path d="M66 26a10 10 0 0 1 0 16M73 20a19 19 0 0 1 0 28M80 14a28 28 0 0 1 0 40" stroke={c.solo} strokeWidth="2.8" fill="none" strokeLinecap="round" />
        </>
      );
    case "GUIDE": // a form, its steps ticked off one by one, and where to go
      return (
        <>
          <rect x="18" y="8" width="40" height="52" rx="6" fill={c.paper} />
          <circle cx="27" cy="20" r="3.5" fill={c.ink} />
          <circle cx="27" cy="32" r="3.5" fill={c.ink} />
          <circle cx="27" cy="44" r="3.5" fill={c.soft} />
          <path d="M35 20h16M35 32h16M35 44h12" stroke={c.soft} strokeWidth="3" strokeLinecap="round" />
          <path d="M76 56s-12-12.5-12-21a12 12 0 0 1 24 0c0 8.5-12 21-12 21z" fill={c.solo} />
          <circle cx="76" cy="35" r="4.5" fill={c.soloInk} />
        </>
      );
    case "REMIND": // a calendar with the day marked, and a bell
      return (
        <>
          <rect x="18" y="12" width="40" height="44" rx="6" fill={c.paper} />
          <path d="M18 18a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v6H18z" fill={c.ink} />
          <circle cx="29" cy="35" r="3" fill={c.soft} />
          <circle cx="38" cy="35" r="3" fill={c.soft} />
          <circle cx="47" cy="35" r="3" fill={c.ink} />
          <circle cx="29" cy="45" r="3" fill={c.soft} />
          <circle cx="38" cy="45" r="3" fill={c.soft} />
          <path d="M74 22a9 9 0 0 1 9 9v7l3 4H62l3-4v-7a9 9 0 0 1 9-9z" fill={c.solo} />
          <path d="M70 46a4 4 0 0 0 8 0" stroke={c.solo} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </>
      );
    case "COLLECT": // a short form being filled in, answer by answer
      return (
        <>
          <rect x="20" y="8" width="40" height="52" rx="6" fill={c.paper} />
          <rect x="28" y="17" width="7" height="7" rx="2" fill={c.ink} />
          <rect x="28" y="30" width="7" height="7" rx="2" fill={c.ink} />
          <rect x="28" y="43" width="7" height="7" rx="2" fill={c.soft} />
          <path d="M40 20.5h13M40 33.5h13M40 46.5h9" stroke={c.soft} strokeWidth="3" strokeLinecap="round" />
          <path d="M66 18h18a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-8l-6 5v-5h-4a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5z" fill={c.solo} />
          <circle cx="69" cy="27" r="1.9" fill={c.soloInk} />
          <circle cx="75" cy="27" r="1.9" fill={c.soloInk} />
          <circle cx="81" cy="27" r="1.9" fill={c.soloInk} />
        </>
      );
    default: // RESOLVE: a complaint noted on a clipboard, and sent on
      return (
        <>
          <rect x="24" y="10" width="38" height="48" rx="6" fill={c.paper} />
          <rect x="35" y="7" width="16" height="8" rx="3" fill={c.ink} />
          <path d="M32 26h22M32 33h22M32 40h14" stroke={c.soft} strokeWidth="3" strokeLinecap="round" />
          <circle cx="70" cy="44" r="11" fill={c.solo} />
          <path d="M65 44l3.5 3.5L75 41" stroke={c.soloInk} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
  }
}

/** A template card's header: a small scene drawn in two blues for the
 * template's job (instead of an icon). The card's background turns solid blue,
 * and the drawing swaps to match, when the card is picked. */
export function TemplateScene({ job, on }: { job: string; on: boolean }) {
  const shape = (["ANSWER", "INFORM", "GUIDE", "REMIND", "COLLECT", "RESOLVE"] as const).includes(job as SceneJob) ? (job as SceneJob) : "ANSWER";
  return (
    <span aria-hidden="true" className={`flex h-[104px] w-full items-center justify-center transition-colors duration-200 ${on ? "bg-v-accent" : "bg-v-pale"}`}>
      <svg viewBox="0 0 104 68" width="124" height="81" className="transition-transform duration-200 group-hover:scale-[1.04]">
        <Scene job={shape} c={on ? INK_ON : INK_OFF} />
      </svg>
    </span>
  );
}
