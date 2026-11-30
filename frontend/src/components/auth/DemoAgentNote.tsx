"use client";

import { useSyncExternalStore } from "react";
import { AudioLines } from "lucide-react";
import { readDemoDraft } from "@/lib/api/try-agent";

const noSubscribe = () => () => {};

/** On sign-up and sign-in, when this browser built an agent on the landing
 * page first: it's saved to the new (or existing) workspace after this step. */
export function DemoAgentNote() {
  const label = useSyncExternalStore(noSubscribe, () => readDemoDraft()?.label ?? "", () => "");
  if (!label) return null;
  return (
    <div className="flex items-center gap-3 rounded-v-md bg-v-pale px-3.5 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-v-fg text-white">
        <AudioLines className="size-4" strokeWidth={1.9} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[14px] font-semibold">{label}</span>
        <span className="text-[12.5px] text-v-muted-2">The agent you built is saved to your sandbox</span>
      </span>
    </div>
  );
}
