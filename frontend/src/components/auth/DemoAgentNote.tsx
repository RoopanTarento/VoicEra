"use client";

import { useSyncExternalStore } from "react";
import { AudioLines } from "lucide-react";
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
 * first: they're all saved to the new (or existing) workspace after this step. */
export function DemoAgentNote() {
  const raw = useSyncExternalStore(noSubscribe, builtNames, () => "[]");
  const names = JSON.parse(raw) as string[];
  if (!names.length) return null;
  const title = names.length === 1 ? names[0] : `${names.at(-1)} and ${names.length - 1} more`;
  return (
    <div className="flex items-center gap-3 rounded-v-md bg-v-pale px-3.5 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-v-fg text-white">
        <AudioLines className="size-4" strokeWidth={1.9} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[14px] font-semibold">{title}</span>
        <span className="text-[12.5px] text-v-muted-2">
          {names.length === 1 ? "The agent you built is saved to your sandbox" : `All ${names.length} agents you built are saved to your sandbox`}
        </span>
      </span>
    </div>
  );
}
