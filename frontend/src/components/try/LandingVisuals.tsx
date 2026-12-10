"use client";

/** The hero's signal: the sound arcs from the VoicEra mark rise softly from
 * the prompt box and fade, one every 1.4 s. Each ``pulse`` (a new phrase, a
 * prompt, a language, the arrow) sends one more. Visitors who ask for less
 * motion see one still, faint arc. */
export function SignalArcs({ pulse }: { pulse: number }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-0 w-0">
      <span className="v-arc" />
      <span className="v-arc" style={{ animationDelay: "1.4s" }} />
      <span className="v-arc" style={{ animationDelay: "2.8s" }} />
      {pulse ? <span key={pulse} className="v-arc v-arc-once" /> : null}
    </span>
  );
}
