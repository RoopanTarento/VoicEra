"use client";

import Link from "next/link";
import { ArrowRight, ArrowUp, Check, Package, PenLine } from "lucide-react";

const BUILDER_POINTS = ["Describe it in a sentence, or pick a package", "Verified knowledge for each department", "Test in the browser or on your phone"];
const SCRATCH_POINTS = ["Your own prompt and knowledge base", "Any provider your workspace has connected", "Phone number and call settings"];

function Points({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {items.map((p) => (
        <li key={p} className="flex items-center gap-2.5 text-[14px] text-v-body">
          <Check className="size-4 shrink-0 text-v-accent" strokeWidth={2.4} />
          {p}
        </li>
      ))}
    </ul>
  );
}

/** The two ways to build an agent: the Package Builder (a prompt or a
 * package, the guided way) and a blank agent from scratch. */
export function BuildChoices() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Link
        href="/package-builder"
        data-tour="new-agent-button"
        className="group flex flex-col gap-5 rounded-[16px] border-2 border-v-accent bg-white p-6 transition-shadow hover:shadow-[0_10px_30px_-16px_rgba(31,78,232,.45)] sm:p-7"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="flex size-11 items-center justify-center rounded-[12px] bg-v-accent text-white">
            <Package className="size-5" strokeWidth={1.9} />
          </span>
          <span className="rounded-[6px] bg-v-pale px-2 py-1 text-[12px] font-semibold text-v-accent">Recommended</span>
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="text-[21px] font-semibold tracking-[-.3px]">Package Builder</span>
          <span className="text-[14.5px] leading-relaxed text-v-muted-2">
            The guided way: an agent ready to test in about a minute, saved to Agents when it sounds right.
          </span>
        </span>
        <span className="flex items-center gap-3 rounded-[10px] border border-v-line bg-v-bg px-3.5 py-2.5">
          <span className="flex-1 truncate text-[13.5px] text-v-muted">Remind mothers about their child&apos;s next vaccination, in Hindi</span>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-v-accent text-white">
            <ArrowUp className="size-3.5" strokeWidth={2.4} />
          </span>
        </span>
        <Points items={BUILDER_POINTS} />
        <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-[14.5px] font-semibold text-v-accent group-hover:text-v-accent-deep">
          Open the Package Builder
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.2} />
        </span>
      </Link>

      <Link
        href="/agent-creation"
        className="group flex flex-col gap-5 rounded-[16px] border border-v-line bg-white p-6 transition-[border-color,box-shadow] hover:border-v-line-strong hover:shadow-[0_10px_30px_-18px_rgba(20,22,26,.35)] sm:p-7"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="flex size-11 items-center justify-center rounded-[12px] bg-v-pale text-v-fg">
            <PenLine className="size-5" strokeWidth={1.9} />
          </span>
          <span className="rounded-[6px] bg-v-bg px-2 py-1 text-[12px] font-semibold text-v-muted-2">Full control</span>
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="text-[21px] font-semibold tracking-[-.3px]">Start from scratch</span>
          <span className="text-[14.5px] leading-relaxed text-v-muted-2">
            Write the prompt and greeting, choose the speech, AI and voice providers, and set the delivery yourself.
          </span>
        </span>
        <Points items={SCRATCH_POINTS} />
        <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-[14.5px] font-semibold text-v-accent group-hover:text-v-accent-deep">
          Start from scratch
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.2} />
        </span>
      </Link>
    </div>
  );
}
