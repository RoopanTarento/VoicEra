"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { FIXED_STACK } from "@/components/try/FixedStack";
import { LogoMark } from "@/components/ui/VoicEraMark";

/** What the prompt router worked out, in names for the screen. */
export interface OrchestrationResult {
  template: string;
  sector: string | null;
  language: string | null;
  /** Questions still to answer after the set-up. */
  remaining: number;
}

const STEP_MS = 480;
const MIN_FIRST_MS = 900;
const HOLD_MS = 900;

/** The assistant's answer to a prompt: VoicEra setting up the agent, step by
 * step (read the request, match a template, department, language, knowledge,
 * voice stack). The first step runs while the router works; once its answer
 * arrives the rest complete one by one, then ``onDone`` moves the flow on. */
export function Orchestration({
  prompt,
  result,
  onDone,
}: {
  prompt: string;
  result: OrchestrationResult | null;
  onDone: () => void;
}) {
  const [done, setDone] = useState(0);
  const started = useRef(0);
  const finish = useRef(onDone);
  useEffect(() => {
    finish.current = onDone;
  }, [onDone]);
  useEffect(() => {
    started.current = Date.now();
  }, []);

  const steps: { label: string; value: React.ReactNode }[] = [
    { label: "Reading your request", value: "Understood" },
    { label: "Matching a template", value: result?.template ?? null },
    { label: "Finding the department", value: result ? (result.sector ?? "You'll pick it next") : null },
    { label: "Choosing the language", value: result ? (result.language ?? "You'll pick it next") : null },
    {
      label: "Loading verified knowledge",
      value: result ? (result.sector ? `Checked cards for ${result.sector}` : "Once the department is set") : null,
    },
    {
      label: "Connecting the voice stack",
      value: result ? (
        <span className="flex flex-wrap gap-1.5">
          {FIXED_STACK.map((s) => (
            <span key={s.kind} className="inline-flex items-center gap-1.5 rounded-[6px] border border-v-line bg-v-bg px-2 py-0.5 text-[12px]">
              <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[.1em] text-v-muted">{s.kind}</span>
              <span className="font-semibold text-v-fg">{s.name}</span>
            </span>
          ))}
        </span>
      ) : null,
    },
  ];

  useEffect(() => {
    if (!result) return;
    const wait = Math.max(0, MIN_FIRST_MS - (Date.now() - started.current));
    const timers = steps.map((_, i) => window.setTimeout(() => setDone(i + 1), wait + i * STEP_MS));
    timers.push(window.setTimeout(() => finish.current(), wait + steps.length * STEP_MS + HOLD_MS));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // The steps are fixed once the result is in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const complete = done >= steps.length;

  return (
    <section className="mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 pb-16 pt-10 sm:px-6 sm:pt-14" aria-live="polite">
      <div className="v-rise-in flex justify-end">
        <p className="m-0 max-w-[85%] rounded-[16px] rounded-br-[4px] bg-v-fg px-4 py-3 text-[15px] leading-relaxed text-white">{prompt}</p>
      </div>

      <div className="v-rise-in flex items-start gap-3" style={{ animationDelay: "0.1s" }}>
        <span className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-full border border-v-line bg-white">
          <LogoMark size={22} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[16px] rounded-tl-[4px] border border-v-line bg-white shadow-[0_1px_2px_rgba(20,22,26,.04),0_12px_32px_-20px_rgba(20,22,26,.25)]">
          <div className="flex items-center justify-between gap-3 border-b border-v-line px-5 py-3.5">
            <span className="text-[15px] font-semibold">{complete ? "Your agent is set up" : "Setting up your agent"}</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-[12px] font-semibold transition-colors ${
                complete ? "bg-[#ecfdf3] text-[#047857]" : "bg-v-pale text-v-accent"
              }`}
            >
              {complete ? (
                <Check className="size-3.5" strokeWidth={2.6} />
              ) : (
                <span className="flex gap-0.5" aria-hidden="true">
                  <span className="v-orch-dot size-1 rounded-full bg-current" />
                  <span className="v-orch-dot size-1 rounded-full bg-current" style={{ animationDelay: ".15s" }} />
                  <span className="v-orch-dot size-1 rounded-full bg-current" style={{ animationDelay: ".3s" }} />
                </span>
              )}
              {complete ? "Ready" : "Working"}
            </span>
          </div>

          <ol className="m-0 flex list-none flex-col p-0 px-5 py-4">
            {steps.map((s, i) => {
              const state = i < done ? "done" : i === done ? "active" : "pending";
              const last = i === steps.length - 1;
              return (
                <li key={s.label} className="relative flex gap-3.5 pb-4 last:pb-0">
                  {/* The rail: a grey track that fills blue as each step completes. */}
                  {!last ? (
                    <span className="absolute left-[11px] top-[26px] h-[calc(100%-22px)] w-[2px] overflow-hidden rounded-full bg-v-track" aria-hidden="true">
                      <span
                        className="block w-full rounded-full bg-v-accent transition-[height] ease-out"
                        style={{ height: i < done ? "100%" : "0%", transitionDuration: `${STEP_MS}ms` }}
                      />
                    </span>
                  ) : null}
                  <span className="relative z-[1] mt-0.5 flex size-6 shrink-0 items-center justify-center" aria-hidden="true">
                    {state === "done" ? (
                      <span className="flex size-6 items-center justify-center rounded-full bg-v-accent text-white animate-v-pop">
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                    ) : state === "active" ? (
                      <span className="v-orch-pulse relative flex size-6 items-center justify-center rounded-full bg-white">
                        <svg viewBox="0 0 24 24" className="v-orch-spin absolute inset-0 size-6">
                          <circle cx="12" cy="12" r="10" fill="none" stroke="#e3e8f8" strokeWidth="2.5" />
                          <circle cx="12" cy="12" r="10" fill="none" stroke="#1f4ee8" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="18 46" />
                        </svg>
                        <span className="size-2 rounded-full bg-v-accent" />
                      </span>
                    ) : (
                      <span className="size-6 rounded-full border-2 border-v-line bg-white" />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                    <span
                      className={`text-[14.5px] transition-colors duration-300 ${
                        state === "pending" ? "text-v-muted" : state === "active" ? "font-semibold text-v-fg" : "font-medium text-v-fg"
                      }`}
                    >
                      {s.label}
                    </span>
                    {state === "done" && s.value ? (
                      <span className="v-rise-in min-w-0 text-[13.5px] text-v-muted-2 sm:text-right">{s.value}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="h-1 w-full bg-v-track" aria-hidden="true">
            <span
              className="block h-full bg-v-accent transition-[width] ease-out"
              style={{ width: `${(done / steps.length) * 100}%`, transitionDuration: `${STEP_MS}ms` }}
            />
          </div>
          {complete && result ? (
            <p className="v-rise-in m-0 border-t border-v-line px-5 py-3 text-[13.5px] text-v-muted-2">
              {result.remaining > 1
                ? `${result.remaining} quick questions to finish it.`
                : result.remaining === 1
                  ? "One quick question to finish it."
                  : "Ready to create."}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
