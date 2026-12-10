"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AudioLines } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HandoffRail } from "@/components/try/HandoffRail";
import { Spinner } from "@/components/ui/Spinner";
import type { EndedCall } from "@/components/try/LiveCall";
import { summariseTryCall, type CallRef, type TryCallSummary } from "@/lib/api/try-agent";
import { showValue } from "@/lib/demo-copy";

/** The agent the visitor just tested, as the "Keep this agent" card shows it. */
export interface KeptAgent {
  name: string;
  /** e.g. "ಕನ್ನಡ Kannada · Health · 22 documents" */
  detail: string;
}

function duration(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m ? `${m} min ${s} s` : `${s} s`;
}

/** After the test call: the template's call record, and the way to launch for real. */
export function CallSummary({
  call,
  callRef,
  language,
  languageName,
  actions,
  onSignIn,
  launch,
  keep,
  phone = false,
}: {
  call: EndedCall;
  callRef: CallRef;
  language: string;
  languageName: string;
  /** Under the transcript: Try again (and whatever else the builder offers). */
  actions: React.ReactNode;
  onSignIn: () => void;
  /** Replaces the "Keep this agent" panel (the sandbox's Package Builder saves instead). */
  launch?: React.ReactNode;
  /** The agent shown in the "Keep this agent" panel. */
  keep?: KeptAgent;
  /** A phone test call: its transcript comes from the call log, shown open. */
  phone?: boolean;
}) {
  const [summary, setSummary] = useState<TryCallSummary | null>(null);
  const [summaryError, setSummaryError] = useState(false);
  const [showTranscript, setShowTranscript] = useState(phone);

  useEffect(() => {
    let cancelled = false;
    summariseTryCall(
      callRef,
      call.transcript.map((l) => ({ role: l.role, text: l.text })),
    )
      .then((s) => !cancelled && setSummary(s))
      .catch(() => !cancelled && setSummaryError(true));
    return () => {
      cancelled = true;
    };
  }, [call, callRef]);

  const nothing = summary && summary.fields.every((f) => f.value === null || (Array.isArray(f.value) && !f.value.length));

  return (
    <section className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:pt-14 animate-v-rise">
      <div className="flex flex-col">
        <h1 className="m-0 text-[30px] font-semibold tracking-tight sm:text-[36px]">How your test call went</h1>
        <p className="m-0 mt-1.5 text-[15px] text-v-muted-2">
          {duration(call.seconds)} · {languageName}
        </p>

        <div className="mt-7 overflow-hidden rounded-v-xl border border-v-line bg-white">
          {summary ? (
            <>
              {summary.fields.map((f, i) => (
                <div key={f.key} className="flex items-baseline justify-between gap-6 border-b border-v-line px-5 py-4 last:border-b-0">
                  <span className="shrink-0 text-[14.5px] text-v-muted-2">{f.label}</span>
                  <span className={`text-right text-[16px] ${i === 0 ? "font-semibold" : ""} text-v-fg`}>{showValue(f.value)}</span>
                </div>
              ))}
              {summary.gaps.length ? (
                <div className="flex items-baseline justify-between gap-6 px-5 py-4">
                  <span className="shrink-0 text-[14.5px] text-v-muted-2">Couldn&apos;t answer</span>
                  <span className="text-right text-[15px] text-v-fg">{summary.gaps.join(" · ")}</span>
                </div>
              ) : null}
            </>
          ) : summaryError ? (
            <p className="m-0 px-5 py-4 text-[14px] text-v-muted-2">Couldn&apos;t sum up this call. The full transcript is below.</p>
          ) : (
            <p className="m-0 flex items-center gap-2 px-5 py-4 text-[14px] text-v-muted-2">
              <Spinner light={false} /> Reading the call…
            </p>
          )}
        </div>
        {nothing ? <p className="m-0 mt-3 text-[13.5px] text-v-muted-2">The call ended before the agent could note anything.</p> : null}

        {call.transcript.length ? (
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            aria-expanded={showTranscript}
            className="mt-5 self-start text-[14px] font-semibold text-v-accent underline underline-offset-4 hover:text-v-accent-deep"
          >
            {showTranscript ? "Hide transcript" : "See full transcript"}
          </button>
        ) : null}
        {phone && !call.transcript.length ? (
          <p className="m-0 mt-5 rounded-v-xl border border-dashed border-v-line bg-white px-5 py-4 text-[14px] text-v-muted-2">
            No transcript for this call: nothing was said that the agent could write down.
          </p>
        ) : null}
        {showTranscript && call.transcript.length ? (
          <ol className="m-0 mt-4 flex list-none flex-col gap-3 rounded-v-xl border border-v-line bg-white p-5">
            {call.transcript.map((l) => (
              <li key={l.key} className="flex flex-col gap-0.5">
                <span className="text-[12.5px] font-semibold text-v-muted-2">{l.role === "agent" ? "Agent" : "You"}</span>
                <span lang={language} className="text-[15px] leading-relaxed">
                  {l.text}
                </span>
                {l.english ? <span className="text-[13.5px] text-v-muted-2">{l.english}</span> : null}
              </li>
            ))}
          </ol>
        ) : null}
        <p className="m-0 mt-4 text-[13px] text-v-muted">
          {phone
            ? "No audio from this call is kept. The transcript is deleted with this test agent."
            : call.transcript.length
              ? "Nothing from this call is kept: no audio is stored, and this transcript goes when you leave."
              : "Nothing from this call is kept: no audio and no transcript are stored."}
        </p>

        <div className="mt-6">{actions}</div>
      </div>

      {launch ?? (
        <aside aria-labelledby="keep-title" className="flex h-fit flex-col gap-5 rounded-[24px] border border-v-line bg-white p-6 shadow-[0_24px_60px_-40px_rgba(31,78,232,.55)] sm:p-7">
          {keep ? (
            <div className="flex items-center gap-3 rounded-[16px] border border-v-line bg-v-surface-sunk p-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-v-accent text-white">
                <AudioLines className="size-[18px]" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-semibold">{keep.name}</span>
                <span className="text-[12.5px] leading-snug text-v-muted-2">{keep.detail}</span>
              </span>
              <span className="ml-auto shrink-0 rounded-full bg-v-ok-tint px-2.5 py-1 text-[11.5px] font-semibold text-v-ok-ink">Tested</span>
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <h2 id="keep-title" className="m-0 text-[22px] font-semibold tracking-tight">
              Keep this agent
            </h2>
            <p className="m-0 text-[14px] leading-relaxed text-v-muted-2">Sign up free and it moves into your sandbox, ready to call real phones.</p>
          </div>
          <HandoffRail current={2} />
          <Button onClick={onSignIn} className="w-full !py-3.5 !text-[15px]">
            Sign up to keep it
          </Button>
          <Link href="/signin" className="text-center text-[14px] font-semibold text-v-accent hover:text-v-accent-deep">
            Already have an account? Sign in
          </Link>
        </aside>
      )}
    </section>
  );
}
