"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, PhoneOff, PhoneCall, RotateCcw, Sparkles } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";

function remaining(iso: string | null): { ms: number; label: string } {
  const ms = iso ? Math.max(0, new Date(iso).getTime() - Date.now()) : 0;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return { ms, label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
}

/** All of today's free browser tries are used: a countdown to new ones, and sign-up. */
export function BrowserTriesUsed({
  resetsAt,
  limit,
  agentNames,
}: {
  resetsAt: string | null;
  limit: number;
  agentNames: string[];
}) {
  const [now, setNow] = useState(() => remaining(resetsAt));
  useEffect(() => {
    const id = window.setInterval(() => setNow(remaining(resetsAt)), 30_000);
    return () => window.clearInterval(id);
  }, [resetsAt]);
  const day = 24 * 3_600_000;
  const share = Math.min(1, now.ms / day);
  const c = 2 * Math.PI * 74;

  return (
    <section className="mx-auto flex w-full max-w-[880px] flex-1 flex-col px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
      <div className="v-rise-in relative overflow-hidden rounded-[30px] bg-[linear-gradient(140deg,#14121a_0%,#172a7a_55%,#1f4ee8_100%)] px-7 py-9 text-white sm:px-10 sm:py-11">
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-36 size-[420px] rounded-full bg-[radial-gradient(circle,rgba(96,165,250,.5),transparent_65%)]" />
        <span aria-hidden="true" className="v-dotgrid-light pointer-events-none absolute inset-0" />
        <div className="relative flex flex-col items-center gap-8 sm:flex-row sm:items-center">
          <div className="relative size-[170px] shrink-0">
            <svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={`New browser tries in ${now.label.replace(":", " hours ")} minutes`}>
              <circle cx="85" cy="85" r="74" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="10" />
              <circle
                cx="85"
                cy="85"
                r="74"
                fill="none"
                stroke="#ffffff"
                strokeWidth="10"
                strokeLinecap="round"
                transform="rotate(-90 85 85)"
                className="v-ring-draw"
                style={{ strokeDasharray: c, strokeDashoffset: c * (1 - share), ["--v-ring-c" as string]: c }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-[10px] tracking-[.14em] text-white/70">NEW TRIES IN</span>
              <span className="text-[32px] font-extrabold tabular-nums tracking-[-.8px]">{now.label}</span>
              <span className="text-[12px] text-white/70">hours : min</span>
            </div>
          </div>
          <div className="flex flex-col gap-3 text-center sm:text-left">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[.16em] text-[#93b4ff]">All {limit} free browser tries used</span>
            <h1 className="m-0 text-[30px] font-extrabold leading-[1.1] tracking-[-.8px] sm:text-[36px]">You&apos;ve built {limit} agents today</h1>
            <p className="m-0 max-w-[46ch] text-[15.5px] font-light leading-relaxed text-white/80">
              Sign up free to keep building now. Every agent you built comes with you, with 240 call minutes a day.
            </p>
            {agentNames.length ? (
              <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                {agentNames.slice(0, 3).map((n, i) => (
                  <span key={`${n}-${i}`} className="rounded-full bg-white/12 px-3 py-1 text-[12.5px] font-semibold">
                    {n}
                  </span>
                ))}
                {agentNames.length > 3 ? <span className="rounded-full bg-white/12 px-3 py-1 text-[12.5px] font-semibold">+{agentNames.length - 3} more</span> : null}
              </div>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-4 sm:justify-start">
              <Link
                href="/signup"
                className="v-shine inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-bold text-v-fg shadow-[0_14px_34px_-12px_rgba(0,0,0,.55)] transition-colors hover:bg-v-pale"
              >
                Sign up to keep building
                <ArrowRight className="size-4" strokeWidth={2.2} />
              </Link>
              <Link href="/signin" className="text-[14.5px] font-semibold text-[#bcd0ff] hover:text-white">
                Sign in to sandbox
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The phone call wasn't answered (or didn't go through): nothing was used. */
export function PhoneNotAnswered({
  to,
  status,
  retriesLeft,
  calling,
  error,
  onCallAgain,
  onEditNumber,
  onNewAgent,
}: {
  to: string;
  status: string;
  retriesLeft: number | null;
  calling: boolean;
  error: string;
  onCallAgain: () => void;
  onEditNumber: () => void;
  onNewAgent: () => void;
}) {
  const reason = /busy/.test(status) ? `${to} was busy` : /fail|reject|cancel/.test(status) ? `The call to ${to} didn't go through` : `No answer on ${to}`;
  const outOfRetries = retriesLeft !== null && retriesLeft <= 0;
  return (
    <section className="mx-auto flex w-full max-w-[720px] flex-1 flex-col px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
      <div className="v-rise-in flex flex-col gap-6 rounded-[30px] border border-v-line bg-white px-7 py-9 shadow-[0_30px_70px_-40px_rgba(20,22,26,.35)] sm:px-10">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <span className="flex size-[84px] shrink-0 items-center justify-center rounded-full bg-[#fff4e5] text-[#b45309]">
            <PhoneOff className="size-9" strokeWidth={1.8} />
          </span>
          <div className="flex flex-col gap-2">
            <h1 className="m-0 text-[26px] font-bold leading-tight tracking-[-.6px] sm:text-[30px]">{reason}</h1>
            <p className="m-0 text-[15px] leading-relaxed text-v-muted-2">This didn&apos;t use your free call. Pick up within 20 seconds when it rings.</p>
            <span className="inline-flex w-fit items-center gap-2 self-center rounded-full bg-[#e9fbf3] px-3 py-1.5 text-[12.5px] font-bold text-[#047857] sm:self-start">
              <Sparkles className="size-3.5" strokeWidth={2.2} />
              Free call still available
              {retriesLeft !== null ? ` · ${retriesLeft} ${retriesLeft === 1 ? "retry" : "retries"} left today` : ""}
            </span>
          </div>
        </div>
        {error ? <p className="m-0 rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-[13.5px] text-v-danger">{error}</p> : null}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
          <button
            type="button"
            onClick={onCallAgain}
            disabled={calling || outOfRetries}
            className="inline-flex items-center gap-2 rounded-full bg-v-accent px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_12px_28px_-12px_rgba(31,78,232,.8)] transition-colors hover:bg-v-accent-deep disabled:opacity-50"
          >
            {calling ? <Spinner /> : <PhoneCall className="size-4" strokeWidth={2} />}
            {calling ? "Calling…" : "Call again"}
          </button>
          <button
            type="button"
            onClick={onNewAgent}
            className="inline-flex items-center gap-2 rounded-full border border-v-line bg-white px-6 py-3.5 text-[15px] font-semibold text-v-fg transition-colors hover:border-v-fg"
          >
            <RotateCcw className="size-4" strokeWidth={2} />
            Build a new agent
          </button>
          <button type="button" onClick={onEditNumber} className="text-[14.5px] font-semibold text-v-accent hover:text-v-accent-deep">
            Edit number
          </button>
        </div>
        {outOfRetries ? <p className="m-0 text-[13.5px] text-v-muted-2">That&apos;s all the retries for today. Try again tomorrow, or test it in your browser.</p> : null}
      </div>
    </section>
  );
}
