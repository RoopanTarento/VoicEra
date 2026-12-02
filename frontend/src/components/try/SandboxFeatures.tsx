"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, X } from "lucide-react";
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

const COPY: Record<Variant, { eyebrow: string; title: string; line: string }> = {
  first: {
    eyebrow: "Agent created",
    title: "Your agent is ready to test",
    line: "When it sounds right, sign up free. Everything you build moves into your workspace, which includes:",
  },
  phone: {
    eyebrow: "Phone test complete",
    title: "Continue testing in your free workspace",
    line: "You've used the free phone test. Sign up to keep calling your phone; your agents come with you. Your workspace includes:",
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
      className={
        variant === "phone"
          ? "inline-flex items-center justify-center gap-2 rounded-[10px] bg-v-accent px-5 py-3 text-[14.5px] font-semibold text-white transition-colors hover:bg-v-accent-deep"
          : "inline-flex items-center justify-center gap-2 rounded-[10px] border border-v-line-strong bg-white px-5 py-3 text-[14.5px] font-semibold text-v-fg transition-colors hover:bg-v-bg"
      }
    >
      Sign up free
      {variant === "phone" ? <ArrowRight className="size-4" strokeWidth={2.2} /> : null}
    </Link>
  );
  const close = (
    <button
      type="button"
      ref={variant === "first" ? (primary as React.RefObject<HTMLButtonElement>) : undefined}
      onClick={onClose}
      className={
        variant === "first"
          ? "inline-flex items-center justify-center rounded-[10px] bg-v-accent px-5 py-3 text-[14.5px] font-semibold text-white transition-colors hover:bg-v-accent-deep"
          : "inline-flex items-center justify-center rounded-[10px] border border-v-line-strong bg-white px-5 py-3 text-[14.5px] font-semibold text-v-fg transition-colors hover:bg-v-bg"
      }
    >
      {variant === "first" ? "Test my agent" : "Not now"}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(20,22,26,.45)] p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sandbox-features-title"
        onClick={(e) => e.stopPropagation()}
        className="v-rise-in relative flex max-h-[92vh] w-full max-w-[640px] flex-col overflow-y-auto rounded-t-[18px] bg-white shadow-[0_24px_64px_-24px_rgba(20,22,26,.45)] sm:rounded-[18px]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-[8px] text-v-muted-2 hover:bg-v-bg hover:text-v-fg"
        >
          <X className="size-4" strokeWidth={2} />
        </button>
        <div className="flex flex-col gap-2 px-7 pb-5 pt-7">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-[6px] bg-[#ecfdf3] px-2 py-1 text-[12px] font-semibold text-[#047857]">
            <CheckCircle2 className="size-3.5" strokeWidth={2.2} />
            {copy.eyebrow}
          </span>
          <h2 id="sandbox-features-title" className="m-0 pr-8 text-[22px] font-semibold leading-tight tracking-[-.4px]">
            {copy.title}
          </h2>
          <p className="m-0 text-[14.5px] leading-relaxed text-v-muted-2">{copy.line}</p>
        </div>

        <ul className="m-0 grid list-none grid-cols-1 gap-px border-y border-v-line bg-v-line p-0 sm:grid-cols-2">
          {SANDBOX_FEATURES.map((f) => (
            <li key={f.stat} className="flex items-start gap-3 bg-white px-7 py-3.5">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-v-pale text-v-accent">
                <f.icon className="size-4" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="flex flex-col">
                <span className="text-[15px] font-semibold tabular-nums">{f.stat}</span>
                <span className="text-[12.5px] leading-snug text-v-muted-2">{f.note}</span>
              </span>
            </li>
          ))}
        </ul>

        {agentNames.length ? (
          <div className="flex flex-col gap-1.5 border-b border-v-line px-7 py-4">
            <span className="text-[12.5px] font-semibold text-v-muted">Comes with you</span>
            {agentNames.slice(-3).map((n, i) => (
              <span key={`${n}-${i}`} className="flex items-center gap-2 text-[14px]">
                <Check className="size-3.5 text-v-accent" strokeWidth={2.6} />
                {n}
              </span>
            ))}
            {agentNames.length > 3 ? <span className="text-[12.5px] text-v-muted">and {agentNames.length - 3} more</span> : null}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-3 px-7 py-5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-center text-[13.5px] text-v-muted-2 sm:text-left">
            Already have an account?{" "}
            <Link href="/signin" className="font-semibold text-v-accent hover:text-v-accent-deep">
              Sign in to sandbox
            </Link>
          </span>
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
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
  );
}
