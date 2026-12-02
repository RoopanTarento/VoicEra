"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, PhoneCall, Sparkles, X } from "lucide-react";
import { SANDBOX_FEATURES } from "@/lib/sandbox-features";

const SHOWN_KEY = "voicera.sandboxFeaturesShown";

/** True the first time this browser finishes building an agent (then never again). */
export function firstAgentBuilt(): boolean {
  try {
    if (localStorage.getItem(SHOWN_KEY) === "1") return false;
    localStorage.setItem(SHOWN_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

type Variant = "first" | "phone";

const COPY: Record<Variant, { eyebrow: string; title: [string, string]; line: string }> = {
  first: {
    eyebrow: "Your first agent is built",
    title: ["Test it now.", "Keep it free, forever."],
    line: "Sign up whenever it sounds right. Everything you build comes with you, into a free sandbox with:",
  },
  phone: {
    eyebrow: "Free phone call · used",
    title: ["Your agent just called you.", "Now keep it."],
    line: "Sign up free to keep calling your phone. Here's everything a free sandbox gives your team:",
  },
};

/** The sandbox's features, over the builder. ``first``: once, after a visitor's
 * first agent (the primary button closes it, so the flow carries on).
 * ``phone``: after the free phone call, when they try again (sign-up first). */
export function SandboxFeatures({
  variant = "first",
  agentNames = [],
  onClose,
}: {
  variant?: Variant;
  /** The agents that move into the account on sign-up. */
  agentNames?: string[];
  onClose: () => void;
}) {
  const primary = useRef<HTMLElement>(null);
  const copy = COPY[variant];

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const signUp = (
    <Link
      href="/signup"
      ref={variant === "phone" ? (primary as React.RefObject<HTMLAnchorElement>) : undefined}
      className="v-shine inline-flex items-center justify-center gap-2 rounded-full bg-v-accent px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_16px_34px_-12px_rgba(31,78,232,.7)] transition-colors hover:bg-v-accent-deep"
    >
      Sign up free
      <ArrowRight className="size-4" strokeWidth={2.2} />
    </Link>
  );
  const close = (
    <button
      type="button"
      ref={variant === "first" ? (primary as React.RefObject<HTMLButtonElement>) : undefined}
      onClick={onClose}
      className={
        variant === "first"
          ? "inline-flex items-center justify-center rounded-full bg-v-fg px-6 py-3.5 text-[15px] font-bold text-white transition-colors hover:bg-[#262833]"
          : "inline-flex items-center justify-center rounded-full border border-v-line bg-white px-5 py-3.5 text-[15px] font-semibold text-v-muted-2 transition-colors hover:text-v-fg"
      }
    >
      {variant === "first" ? "Test my agent" : "Maybe later"}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(12,14,32,.58)] p-0 backdrop-blur-[7px] sm:items-center sm:p-6"
      onClick={onClose}
    >
      <span aria-hidden="true" className="v-float pointer-events-none absolute left-[18%] top-[16%] hidden size-3.5 rounded-[4px] bg-[#4f8cff] sm:block" />
      <span aria-hidden="true" className="v-float pointer-events-none absolute right-[20%] top-[22%] hidden size-2.5 rounded-full bg-[#34d399] sm:block" style={{ animationDelay: ".6s" }} />
      <span aria-hidden="true" className="v-float pointer-events-none absolute bottom-[18%] left-[22%] hidden size-2.5 rounded-full bg-[#fbbf24] sm:block" style={{ animationDelay: "1.1s" }} />
      <span aria-hidden="true" className="v-float pointer-events-none absolute bottom-[22%] right-[18%] hidden size-3 rounded-[4px] bg-[#f472b6] sm:block" style={{ animationDelay: ".3s" }} />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sandbox-features-title"
        onClick={(e) => e.stopPropagation()}
        className="v-rise-in relative w-full max-w-[760px] rounded-t-[30px] bg-[linear-gradient(135deg,#4f8cff,#1f4ee8_40%,#14121a_70%,#34d399)] p-[2px] shadow-[0_40px_120px_-30px_rgba(0,0,0,.7)] sm:rounded-[32px]"
      >
        <div className="max-h-[92vh] overflow-y-auto rounded-t-[28px] bg-white sm:rounded-[30px]">
          <div className="relative overflow-hidden bg-[linear-gradient(140deg,#14121a_0%,#172a7a_48%,#1f4ee8_100%)] px-6 pb-7 pt-8 text-white sm:px-10">
            <span aria-hidden="true" className="pointer-events-none absolute -right-28 -top-36 size-[380px] rounded-full bg-[radial-gradient(circle,rgba(96,165,250,.6),transparent_65%)]" />
            <span aria-hidden="true" className="v-dotgrid-light pointer-events-none absolute inset-0" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-5 top-5 flex size-10 items-center justify-center rounded-full border border-white/20 bg-white/[.08] text-white transition-colors hover:bg-white/15"
            >
              <X className="size-4" strokeWidth={2.2} />
            </button>
            <div className="relative flex items-center gap-5 pr-10">
              <span className="relative flex size-[70px] shrink-0 items-center justify-center">
                <span aria-hidden="true" className="v-ripple absolute inset-0 rounded-full border-2 border-[#34d399]/70" />
                <span aria-hidden="true" className="v-ripple absolute inset-0 rounded-full border-2 border-[#34d399]/70" style={{ animationDelay: "1s" }} />
                <span className="flex size-[60px] items-center justify-center rounded-full bg-white text-v-accent">
                  {variant === "phone" ? <PhoneCall className="size-7" strokeWidth={2} /> : <Sparkles className="size-7" strokeWidth={2} />}
                </span>
              </span>
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[.16em] text-[#93b4ff]">{copy.eyebrow}</span>
                <h2 id="sandbox-features-title" className="m-0 text-[25px] font-extrabold leading-[1.1] tracking-[-.7px] sm:text-[30px]">
                  {copy.title[0]}
                  <br />
                  {copy.title[1]}
                </h2>
              </div>
            </div>
            <p className="relative m-0 mt-4 max-w-[56ch] text-[15px] font-light leading-relaxed text-white/80">{copy.line}</p>
          </div>

          <div className="flex flex-col gap-5 px-6 pb-7 pt-6 sm:px-10">
            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
              {SANDBOX_FEATURES.map((f, i) => (
                <li
                  key={f.stat}
                  style={{ animationDelay: `${0.2 + i * 0.07}s` }}
                  className="v-rise-in flex flex-col gap-2 rounded-[20px] border border-v-line bg-[#fbfcff] p-4"
                >
                  <span className={`flex size-9 items-center justify-center rounded-[11px] ${f.tint}`}>
                    <f.icon className="size-[18px]" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="text-[21px] font-extrabold leading-none tracking-[-.5px] sm:text-[23px]">{f.stat}</span>
                  <span className="text-[12.5px] leading-snug text-v-muted-2">{f.note}</span>
                </li>
              ))}
            </ul>

            {agentNames.length ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[16px] bg-[#f4f6fd] px-4 py-3">
                <span className="mr-1 text-[13.5px] font-semibold text-v-muted-2">Coming with you:</span>
                {agentNames.slice(0, 4).map((n, i) => (
                  <span key={`${n}-${i}`} className="rounded-full border border-[#dfe4f5] bg-white px-3 py-1 text-[12.5px] font-semibold">
                    {n}
                  </span>
                ))}
                {agentNames.length > 4 ? <span className="text-[12.5px] font-semibold text-v-muted-2">+{agentNames.length - 4} more</span> : null}
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-center text-[13.5px] text-v-muted-2 sm:text-left">
                Already have an account?{" "}
                <Link href="/signin" className="font-semibold text-v-accent hover:text-v-accent-deep">
                  Sign in to sandbox
                </Link>
              </span>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                {variant === "first" ? (
                  <>
                    {signUp}
                    {close}
                  </>
                ) : (
                  <>
                    {close}
                    {signUp}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
