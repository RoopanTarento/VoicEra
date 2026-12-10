"use client";

import { useSyncExternalStore } from "react";
import { AudioLines } from "lucide-react";
import { HandoffRail } from "@/components/try/HandoffRail";
import { readDemoDraft } from "@/lib/api/try-agent";

const noSubscribe = () => () => {};
const BUILT_KEY = "voicera.builtAgents";

/** The agents this browser built on the landing page (names only, newest last). */
function builtNames(): string {
  try {
    const raw = JSON.parse(localStorage.getItem(BUILT_KEY) ?? "[]");
    const names = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
    const legacy = readDemoDraft()?.label;
    const all = names.length ? names : legacy ? [legacy] : [];
    return JSON.stringify(all);
  } catch {
    return "[]";
  }
}

/** On sign-up and sign-in, when this browser built agents on the landing page
 * first: the agent stays on screen ("Coming with you"), with the three steps
 * and this one marked, so the visitor sees where it's going. They're all saved
 * to the new (or existing) workspace right after this step. */
export function DemoAgentNote({ mode = "signup" }: { mode?: "signup" | "signin" }) {
  const raw = useSyncExternalStore(noSubscribe, builtNames, () => "[]");
  const names = JSON.parse(raw) as string[];
  if (!names.length) return null;
  const latest = names.at(-1) ?? names[0];
  const more = names.length - 1;
  return (
    <section
      aria-label="Coming with you"
      className="flex flex-col gap-4 rounded-v-xl border border-v-line bg-white p-4 shadow-[0_18px_44px_-34px_rgba(31,78,232,.6)]"
    >
      <span className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-v-accent">Coming with you</span>
      <div className="flex items-center gap-3 rounded-[14px] border border-v-accent/30 bg-v-pale/50 px-3 py-2.5 shadow-[0_0_0_4px_rgba(31,78,232,.06)]">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-v-accent text-white">
          <AudioLines className="size-4" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[14px] font-semibold">{latest}</span>
          <span className="text-[12.5px] text-v-muted-2">
            {more ? `and ${more} more ${more === 1 ? "agent" : "agents"} you built` : "The agent you built and tested"}
          </span>
        </span>
      </div>
      <HandoffRail current={2} compact accountLabel={mode === "signin" ? "Sign in to your sandbox" : "Create your free account"} />
    </section>
  );
}
