"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock3, Monitor, PhoneCall, X } from "lucide-react";
import { Ai4iInitiative, LogoMark } from "@/components/ui/VoicEraMark";
import { FIXED_STACK } from "@/components/try/FixedStack";
import { UsageMeter, untilLabel } from "@/components/try/TrialUsage";
import { SANDBOX_FEATURES } from "@/lib/sandbox-features";
import type { TryAllowance } from "@/lib/api/try-agent";

export type TrialEndedKind = "browser" | "phone";

const COPY: Record<TrialEndedKind, { chip: string; title: string; line: string }> = {
  browser: {
    chip: "Free tests used",
    title: "You've used today's free tests",
    line: "Sign up free to keep building right now. Every agent you made here moves into your own sandbox, ready to call again.",
  },
  phone: {
    chip: "Free phone call used",
    title: "That was your free phone call",
    line: "Sign up free to keep calling your phone. Every agent you made here moves into your own sandbox, with up to 60 phone minutes a day.",
  },
};

/** Shown when a visitor presses "Try again" with their free tries used up: why
 * they can't go again, what they've built, and (in the dark panel) everything
 * the free sandbox gives them once they sign up. */
export function TrialEnded({
  kind,
  allowance,
  resetsAt,
  agentNames,
  onBrowserTest,
  onClose,
}: {
  kind: TrialEndedKind;
  allowance: TryAllowance | null;
  /** When new browser tests arrive (browser only). */
  resetsAt: string | null;
  agentNames: string[];
  /** Phone only, when browser tests are left: build one for the browser instead. */
  onBrowserTest?: () => void;
  onClose: () => void;
}) {
  const primary = useRef<HTMLAnchorElement>(null);
  const copy = COPY[kind];
  const [until, setUntil] = useState(() => untilLabel(resetsAt));

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  useEffect(() => {
    const id = window.setInterval(() => setUntil(untilLabel(resetsAt)), 30_000);
    return () => window.clearInterval(id);
  }, [resetsAt]);

  const browser = allowance?.browser ?? { limit: 4, used: kind === "browser" ? 4 : 0, left: kind === "browser" ? 0 : 4, resets_at: null };
  const phone = allowance?.phone ?? { limit: 1, used: kind === "phone" ? 1 : 0, left: kind === "phone" ? 0 : 1, retries_left: 0 };
  const browserLeft = kind === "phone" && onBrowserTest && (browser.left === null || browser.left > 0);

  return (
    <div
      className="v-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[rgba(20,22,26,.55)] backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-ended-title"
        onClick={(e) => e.stopPropagation()}
        className="v-modal-in relative grid w-full max-w-[980px] grid-cols-1 overflow-hidden rounded-t-[20px] bg-white shadow-[0_32px_80px_-24px_rgba(20,22,26,.55)] sm:rounded-[20px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 flex size-9 items-center justify-center rounded-[9px] text-v-muted-2 transition-colors hover:bg-v-soft hover:text-v-fg lg:text-white/70 lg:hover:bg-white/10 lg:hover:text-white"
        >
          <X className="size-4" strokeWidth={2} />
        </button>

        {/* Left: why, what they built, and the way on. */}
        <div className="flex flex-col gap-6 px-6 pb-7 pt-8 sm:px-9 sm:pb-9 sm:pt-10">
          <div className="flex flex-col gap-3">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-[7px] bg-v-warning-pale px-2.5 py-1 text-[12.5px] font-semibold text-v-warning-deep">
              {kind === "phone" ? <PhoneCall className="size-3.5" strokeWidth={2.2} /> : <Clock3 className="size-3.5" strokeWidth={2.2} />}
              {copy.chip}
            </span>
            <h2 id="trial-ended-title" className="m-0 pr-8 text-[28px] font-extrabold leading-[1.15] tracking-[-.7px] lg:pr-0">
              {copy.title}
            </h2>
            <p className="m-0 text-[15px] leading-relaxed text-v-muted-2">{copy.line}</p>
          </div>

          <div className="flex flex-col divide-y divide-v-hairline rounded-[14px] border border-v-line">
            {browser.limit !== null && browser.left !== null ? (
              <UsageRow
                icon={<Monitor className="size-4" strokeWidth={2} />}
                label="Browser test calls"
                used={browser.used}
                limit={browser.limit}
                note={browser.left > 0 ? `${browser.left} left today` : `New ones in ${until}`}
              />
            ) : null}
            <UsageRow
              icon={<PhoneCall className="size-4" strokeWidth={2} />}
              label="Phone test call"
              used={phone.used}
              limit={phone.limit}
              note={phone.left > 0 ? "Still free to use" : phone.limit === 1 ? "One per visitor" : "All used"}
            />
          </div>

          {agentNames.length ? (
            <div className="flex flex-col gap-2">
              <span className="text-[12.5px] font-semibold text-v-muted">
                {agentNames.length === 1 ? "Your agent comes with you" : `Your ${agentNames.length} agents come with you`}
              </span>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {agentNames.slice(-3).map((n, i) => (
                  <li key={`${n}-${i}`} className="inline-flex items-center gap-1.5 rounded-[8px] bg-v-pale px-2.5 py-1.5 text-[13px] font-semibold text-v-accent">
                    <Check className="size-3.5" strokeWidth={2.6} />
                    {n}
                  </li>
                ))}
                {agentNames.length > 3 ? (
                  <li className="inline-flex items-center px-1 text-[13px] text-v-muted">and {agentNames.length - 3} more</li>
                ) : null}
              </ul>
            </div>
          ) : null}

          <div className="mt-auto flex flex-col gap-3 pt-1">
            <Link
              ref={primary}
              href="/signup"
              className="inline-flex w-full items-center justify-center gap-2 rounded-[11px] bg-v-accent px-5 py-3.5 text-[15px] font-semibold text-white shadow-[var(--v-shadow-primary)] transition-colors hover:bg-v-accent-deep"
            >
              Sign up free and keep building
              <ArrowRight className="size-4" strokeWidth={2.2} />
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-3 text-[13.5px]">
              <span className="text-v-muted-2">
                Have an account?{" "}
                <Link href="/signin" className="font-semibold text-v-accent hover:text-v-accent-deep">
                  Sign in to sandbox
                </Link>
              </span>
              {browserLeft ? (
                <button type="button" onClick={onBrowserTest} className="font-semibold text-v-fg hover:text-v-accent">
                  Test in the browser instead
                </button>
              ) : (
                <button type="button" onClick={onClose} className="font-semibold text-v-muted-2 hover:text-v-fg">
                  Not now
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: the free sandbox, in the brand's dark panel. */}
        <aside aria-label="Your free sandbox" className="flex flex-col gap-6 bg-[#14161a] px-6 pb-7 pt-8 text-white sm:px-9 sm:pb-9 sm:pt-10">
          <div className="flex flex-col gap-3">
            <span className="flex items-center gap-2.5">
              <LogoMark size={26} white />
              <span className="text-[15px] font-bold tracking-[-.2px]">VoicEra Sandbox</span>
              <span className="rounded-[6px] bg-v-accent px-2 py-0.5 text-[11.5px] font-semibold">Free</span>
            </span>
            <h3 className="m-0 text-[20px] font-bold leading-snug tracking-[-.3px]">Everything in your free sandbox</h3>
          </div>

          <ul className="m-0 grid list-none grid-cols-1 gap-x-5 gap-y-4 p-0 sm:grid-cols-2 lg:grid-cols-1">
            {SANDBOX_FEATURES.map((f, i) => (
              <li key={f.stat} className="v-rise-in flex items-start gap-3" style={{ animationDelay: `${0.12 + i * 0.05}s` }}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-v-accent text-white">
                  <f.icon className="size-[17px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[15.5px] font-bold tabular-nums tracking-[-.2px]">{f.stat}</span>
                  <span className="text-[12.5px] leading-snug text-white/60">{f.note}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2 border-t border-white/10 pt-5">
            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[.14em] text-white/45">Every agent runs on</span>
            <span className="flex flex-wrap gap-1.5">
              {FIXED_STACK.map((s) => (
                <span key={s.kind} className="inline-flex items-center gap-1.5 rounded-[7px] bg-white/[.07] px-2.5 py-1 text-[12.5px] ring-1 ring-white/10">
                  <span className="font-mono text-[9.5px] font-medium uppercase tracking-[.1em] text-[#9db3ff]">{s.kind}</span>
                  <span className="font-semibold">{s.name}</span>
                </span>
              ))}
            </span>
          </div>

          <Ai4iInitiative className="mt-auto pt-2 [&_img]:h-8" />
        </aside>
      </div>
    </div>
  );
}

function UsageRow({ icon, label, used, limit, note }: { icon: React.ReactNode; label: string; used: number; limit: number; note: string }) {
  return (
    <div className="flex items-center gap-3.5 px-4 py-3.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-v-soft text-v-muted-2">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3 text-[13.5px]">
          <span className="font-semibold">{label}</span>
          <span className="tabular-nums text-v-muted">
            {Math.min(used, limit)} of {limit} used
          </span>
        </span>
        <UsageMeter used={used} limit={limit} />
        <span className="text-[12px] text-v-muted">{note}</span>
      </span>
    </div>
  );
}
