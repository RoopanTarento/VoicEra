"use client";

import { Check, Monitor, Package, RotateCcw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { Stage } from "@/components/try/TryFlow";

const STEPS: { label: string; stages: Stage[] }[] = [
  { label: "Package", stages: ["landing"] },
  { label: "Questions", stages: ["q1", "q2", "q3", "q4", "creating"] },
  { label: "Test call", stages: ["ready", "call", "phone"] },
  { label: "Save", stages: ["summary"] },
];

const ORDER: Stage[] = ["landing", "q1", "q2", "q3", "q4", "creating", "ready", "call", "phone", "summary"];

function Row({ label, value, done }: { label: string; value: React.ReactNode; done: boolean }) {
  return (
    <li className="flex items-start gap-3 border-b border-v-line py-3 last:border-b-0">
      <span
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${done ? "bg-v-fg text-white" : "border border-v-line-strong"}`}
        aria-hidden
      >
        {done ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-dim">{label}</span>
        <span className={`truncate text-[14px] ${done ? "font-semibold text-v-fg" : "text-v-muted"}`}>{value}</span>
      </span>
    </li>
  );
}

/** The Package Builder inside the sandbox: the same builder as the public page,
 * in the app's frame. A progress strip on top, and a "Your agent" panel that
 * fills in as each answer is given, so the package is visible while it's built. */
export function PackageBuilderFrame({
  stage,
  templateName,
  sectorName,
  cards,
  languageName,
  delivery,
  onRestart,
  children,
}: {
  stage: Stage;
  templateName: string | null;
  sectorName: string | null;
  cards: number | null;
  languageName: string | null;
  delivery: "browser" | "phone" | null;
  onRestart: () => void;
  children: React.ReactNode;
}) {
  const current = Math.max(0, STEPS.findIndex((s) => s.stages.includes(stage)));
  // An answer counts as given once the builder has moved beyond its question.
  const past = (question: Stage) => ORDER.indexOf(stage) > ORDER.indexOf(question);
  const live = stage === "call" || stage === "phone";
  // The summary brings its own "Save to Agents" panel on the right.
  const panel = stage !== "summary";

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-v-dim">
            <Package className="size-3.5" strokeWidth={2} />
            Package Builder
          </span>
          <h1 className="text-[30px] font-extrabold leading-[1.1] tracking-[-.7px] text-v-fg">Build an agent from a prompt or a package</h1>
          <p className="m-0 max-w-[64ch] text-[14px] font-light text-v-muted-2">
            Describe it in a sentence, or start from a package with verified knowledge for a public service. Test it in the browser or on your phone, then save it to Agents.
          </p>
        </div>
        {stage !== "landing" && !live ? (
          <Button variant="outline" size="sm" onClick={onRestart}>
            <RotateCcw className="size-3.5" strokeWidth={2} />
            Start over
          </Button>
        ) : null}
      </div>

      <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s.label} aria-current={i === current ? "step" : undefined} className="flex flex-col gap-2">
            <span className={`h-1 rounded-full ${i <= current ? "bg-v-accent" : "bg-v-track"}`} />
            <span className={`text-[12.5px] font-semibold ${i === current ? "text-v-fg" : "text-v-muted"}`}>
              {i + 1}. {s.label}
            </span>
          </li>
        ))}
      </ol>

      <div className={`grid grid-cols-1 gap-8 ${panel ? "xl:grid-cols-[minmax(0,1fr)_280px]" : ""}`}>
        <div className="flex min-w-0 flex-col">{children}</div>
        {panel ? (
        <aside className="hidden h-fit flex-col rounded-v-xl border border-v-line bg-white px-5 py-4 shadow-[var(--v-shadow-card)] xl:sticky xl:top-6 xl:flex" aria-label="Your agent">
          <span className="text-[15px] font-semibold tracking-tight">Your agent</span>
          <ul className="m-0 mt-1 list-none p-0">
            <Row label="Package" value={templateName ?? "Pick a package"} done={Boolean(templateName)} />
            <Row label="Department" value={sectorName ?? "Question 1"} done={past("q1") && Boolean(sectorName)} />
            <Row
              label="Knowledge"
              value={cards !== null && past("q2") ? `${cards} verified ${cards === 1 ? "card" : "cards"}` : "Question 2"}
              done={cards !== null && past("q2")}
            />
            <Row label="Language" value={languageName && past("q3") ? languageName : "Question 3"} done={Boolean(languageName) && past("q3")} />
            <Row
              label="Test call"
              value={
                delivery && past("q4") ? (
                  <span className="inline-flex items-center gap-1.5">
                    {delivery === "phone" ? <Smartphone className="size-3.5" strokeWidth={2} /> : <Monitor className="size-3.5" strokeWidth={2} />}
                    {delivery === "phone" ? "On my phone" : "In the browser"}
                  </span>
                ) : (
                  "Question 4"
                )
              }
              done={Boolean(delivery) && past("q4")}
            />
          </ul>
        </aside>
        ) : null}
      </div>
    </div>
  );
}

/** "Save to Agents": a quiet link-button under the test call, or the dark panel after it. */
export function SaveToAgents({
  onSave,
  saving,
  error,
  panel = false,
}: {
  onSave: () => void;
  saving: boolean;
  error: string;
  panel?: boolean;
}) {
  const errorLine = error ? (
    <p role="alert" className={`m-0 text-[13px] ${panel ? "text-red-200" : "text-v-danger"}`}>
      {error}
    </p>
  ) : null;

  if (!panel) {
    return (
      <div className="mt-6 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-v-accent underline underline-offset-4 hover:text-v-accent-deep disabled:opacity-50"
        >
          {saving ? <Spinner light={false} /> : null}
          {saving ? "Saving…" : "Save to Agents without a test call"}
        </button>
        {errorLine}
      </div>
    );
  }

  return (
    <aside className="flex h-fit flex-col gap-5 rounded-[24px] bg-v-fg px-7 py-8 text-white">
      <h2 className="m-0 text-[22px] font-semibold tracking-tight">Happy with it?</h2>
      <p className="m-0 text-[14.5px] font-light leading-relaxed text-white/70">
        Save it to Agents. It keeps this package&apos;s knowledge, flows and greeting, and runs on your workspace&apos;s voice providers.
        From there, give it a phone number or a campaign.
      </p>
      <Button onClick={onSave} disabled={saving} className="w-full !py-3.5 !text-[15px]">
        {saving ? <Spinner /> : null}
        {saving ? "Saving…" : "Save to Agents"}
      </Button>
      {errorLine}
    </aside>
  );
}
