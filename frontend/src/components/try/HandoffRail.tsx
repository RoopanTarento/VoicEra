"use client";

import { Check } from "lucide-react";

/** The three steps an agent built before signing up goes through: built and
 * tested, the visitor's account, then the workspace. ``current`` is the step
 * the visitor is on (the earlier ones show as done). */
export function HandoffRail({
  current,
  accountLabel = "Create your free account",
  compact = false,
}: {
  current: 2 | 3;
  accountLabel?: string;
  compact?: boolean;
}) {
  const steps = [
    { title: "Built and tested", note: "Your agent and its test call are ready." },
    { title: accountLabel, note: current === 2 ? "You're here" : "Done" },
    { title: "It moves into your workspace", note: "Then it can call real phones and run campaigns." },
  ];
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < current || (n === 3 && current === 3);
        const now = n === current && !done;
        const last = n === steps.length;
        return (
          <li key={s.title} className={`relative grid grid-cols-[26px_1fr] gap-3 ${last ? "" : compact ? "pb-3" : "pb-4"}`}>
            {!last ? (
              <span
                aria-hidden="true"
                className={`absolute left-[12px] top-[28px] bottom-1 w-[2px] rounded-full ${n < current ? "bg-v-accent" : "bg-v-line"}`}
              />
            ) : null}
            <span
              className={`relative flex size-[26px] items-center justify-center rounded-full text-[12px] font-bold ${
                done
                  ? "bg-v-accent text-white"
                  : now
                    ? "border-2 border-v-accent bg-white text-v-accent shadow-[0_0_0_4px_rgba(31,78,232,.12)]"
                    : "border-2 border-v-line-strong bg-white text-v-muted"
              }`}
            >
              {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : n}
            </span>
            <span className="flex min-w-0 flex-col pt-[3px]">
              <span className={`text-[14px] font-semibold ${n > current ? "text-v-muted-2" : "text-v-fg"}`}>{s.title}</span>
              {!compact || now ? <span className={`text-[12.5px] ${now ? "font-semibold text-v-accent" : "text-v-muted-2"}`}>{s.note}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
