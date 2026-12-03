"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { VoiceWave } from "@/components/try/VoiceWave";
import {
  buildTryAgent,
  prepareTryCall,
  registerTryCall,
  type DemoAnswers,
  type TryAgent,
  type TryDelivery,
  type TryPrepared,
  type TryStack,
} from "@/lib/api/try-agent";
import { ApiError } from "@/lib/api/http";

export interface CreatedAgent {
  agent: TryAgent;
  prepared: TryPrepared;
  callId: string;
}

/** Agent assembly (the "Creating your agent" checklist); moves on by itself when done. */
export function Creating({
  answers,
  languageName,
  expectedCards,
  onDone,
  onBack,
  delivery = "browser",
  signedIn = false,
  onLimit,
}: {
  answers: DemoAnswers;
  languageName: string;
  /** Shown before the server answers; replaced by the real count. */
  expectedCards: number | null;
  onDone: (created: CreatedAgent) => void;
  onBack: () => void;
  delivery?: TryDelivery;
  signedIn?: boolean;
  /** Signed out: the server refused because a free allowance is used up. */
  onLimit?: (err: ApiError) => void;
}) {
  const [done, setDone] = useState(0);
  const [agent, setAgent] = useState<TryAgent | null>(null);
  const [stack, setStack] = useState<TryStack | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const finish = useRef(onDone);
  const limit = useRef(onLimit);
  useEffect(() => {
    finish.current = onDone;
    limit.current = onLimit;
  }, [onDone, onLimit]);
  const key = JSON.stringify(answers);

  const cards = agent?.cards ?? expectedCards;
  const voice = stack?.tts ? ` (${stack.tts})` : "";
  const steps = [
    "Loading the greeting and question flows",
    cards === null ? "Loading the knowledge cards" : `Loading ${cards} checked knowledge ${cards === 1 ? "card" : "cards"}`,
    `Setting up the ${languageName} voice${voice}`,
    "Getting the test call ready",
  ];

  useEffect(() => {
    let cancelled = false;
    const step = (n: number) => !cancelled && setDone(n);
    const body = JSON.parse(key) as DemoAnswers;
    (async () => {
      try {
        const built = await buildTryAgent(body);
        if (cancelled) return;
        setAgent(built);
        if (built.stack) setStack(built.stack);
        step(1);
        // The cards came with the agent (Verified and Partly verified rows only).
        await new Promise((r) => setTimeout(r, 450));
        step(2);
        if (!built.stack) throw new Error(built.stack_error || `Test calls in ${languageName} aren't available yet.`);
        const prepared = await prepareTryCall(body, built.greeting, delivery, signedIn);
        if (cancelled) return;
        setStack(prepared.stack);
        step(3);
        const { call_id } = await registerTryCall(prepared.agent_id, prepared.preview_token, signedIn);
        if (cancelled) return;
        step(4);
        await new Promise((r) => setTimeout(r, 500));
        if (!cancelled) finish.current({ agent: { ...built, opening: prepared.opening }, prepared, callId: call_id });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && (err.code === "browser_tries_used" || err.code === "phone_call_used") && limit.current) {
          limit.current(err);
          return;
        }
        setError(err instanceof Error ? err.message : "Something went wrong.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, languageName, attempt, delivery, signedIn]);

  return (
    <section className="mx-auto flex w-full max-w-[560px] flex-col items-center px-4 pb-16 pt-14 text-center sm:px-6 animate-v-rise">
      {/* Ripples and moving voice bars while it works; a check when it's done. */}
      <span className="relative flex size-[96px] items-center justify-center">
        {!error && done < steps.length ? (
          <>
            <span className="absolute inset-0 rounded-full bg-v-pale animate-v-pulse motion-reduce:animate-none" />
            <span className="absolute inset-0 rounded-full bg-v-pale animate-v-pulse [animation-delay:0.8s] motion-reduce:animate-none" />
          </>
        ) : null}
        <span className="relative flex size-[96px] items-center justify-center rounded-full bg-v-pale">
          {done >= steps.length ? (
            <span className="flex size-12 items-center justify-center rounded-full bg-v-accent text-white animate-v-pop">
              <Check className="size-6" strokeWidth={2.6} />
            </span>
          ) : (
            <VoiceWave bars={5} height={38} barWidth={5} gap={5} className="bg-v-fg" paused={Boolean(error)} />
          )}
        </span>
      </span>
      <h1 className="m-0 mt-6 text-[30px] font-semibold tracking-tight sm:text-[34px]">Creating your agent</h1>
      <p className="m-0 mt-1.5 text-[15px] font-light text-v-muted-2">About 20 seconds.</p>

      <ol className="relative m-0 mt-8 flex w-full list-none flex-col gap-4 overflow-hidden rounded-v-xl border border-v-line bg-white px-6 py-5 text-left">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-v-accent transition-transform duration-700 ease-out"
          style={{ transform: `scaleX(${done / steps.length})` }}
        />
        {steps.map((label, i) => {
          const state = i < done ? "done" : i === done && !error ? "active" : "waiting";
          return (
            <li key={i} className="flex items-center gap-3 text-[15px]">
              <span className="flex size-5 shrink-0 items-center justify-center">
                {state === "done" ? (
                  <Check className="size-5 text-v-fg animate-v-pop" strokeWidth={2.4} />
                ) : state === "active" ? (
                  <Spinner light={false} />
                ) : (
                  <span className="size-[18px] rounded-full border-2 border-v-line-strong" />
                )}
              </span>
              <span className={state === "active" ? "font-semibold text-v-fg" : state === "done" ? "text-v-fg" : "text-v-muted"}>{label}</span>
            </li>
          );
        })}
      </ol>

      {error ? (
        <div role="alert" className="mt-4 flex w-full flex-col items-start gap-3 rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-left text-[13.5px] text-v-danger">
          {error}
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                setError("");
                setDone(0);
                setAttempt((a) => a + 1);
              }}
            >
              Try again
            </Button>
            <Button size="sm" variant="ghost" onClick={onBack}>
              Change language
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-8 flex w-full items-center justify-between gap-3">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted-2">Runs on a fixed stack</span>
        <span className="text-[13px] text-v-muted">Same for every demo agent</span>
      </div>
      <div className="mt-3 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
        {(
          [
            ["Listens with", stack?.stt],
            ["Thinks with", stack?.llm],
            ["Speaks with", stack?.tts],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 rounded-v-md bg-v-soft px-4 py-3">
            <span className="text-[12.5px] text-v-muted-2">{label}</span>
            <span className="break-words text-[14px] font-semibold leading-snug text-v-fg">{value ?? "…"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
