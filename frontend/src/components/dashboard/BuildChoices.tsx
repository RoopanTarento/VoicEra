"use client";

import Link from "next/link";
import { ArrowRight, ArrowUp, Check, Package, PenLine, Sparkles } from "lucide-react";

const SCRATCH_POINTS = ["Your own prompt and knowledge base", "Any provider your workspace has connected", "Phone number and call settings"];

/** The two ways to build an agent: the Package Builder (a prompt or a
 * package, the guided way) and a blank agent from scratch. */
export function BuildChoices() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <Link
        href="/package-builder"
        data-tour="new-agent-button"
        className="v-rise-in group relative flex flex-col gap-6 overflow-hidden rounded-[28px] bg-[linear-gradient(140deg,#14121a_0%,#172a7a_52%,#1f4ee8_100%)] p-7 text-white shadow-[0_30px_70px_-34px_rgba(31,78,232,.7)] transition-transform duration-200 hover:-translate-y-1 sm:p-8"
      >
        <span aria-hidden="true" className="pointer-events-none absolute -right-28 -top-32 size-[360px] rounded-full bg-[radial-gradient(circle,rgba(96,165,250,.55),transparent_65%)]" />
        <span aria-hidden="true" className="v-dotgrid-light pointer-events-none absolute inset-0" />
        <span className="relative flex items-center justify-between gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-v-accent">
            <Package className="size-6" strokeWidth={1.8} />
          </span>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[.14em]">
            Recommended
          </span>
        </span>
        <span className="relative flex flex-col gap-2">
          <span className="text-[26px] font-extrabold tracking-[-.6px]">Package Builder</span>
          <span className="max-w-[48ch] text-[15px] font-light leading-relaxed text-white/80">
            Describe the agent in a sentence, or start from a ready-made package with verified knowledge for a department.
            Talk to it in about a minute, then save it to Agents.
          </span>
        </span>
        {/* A glimpse of the composer it opens. */}
        <span className="relative flex items-center gap-3 rounded-[20px] border border-white/15 bg-white/[.08] px-4 py-3 backdrop-blur">
          <Sparkles className="size-4 shrink-0 text-[#93b4ff]" strokeWidth={2} />
          <span className="flex-1 truncate text-[14px] text-white/70">Remind mothers about their child&apos;s next vaccination, in Hindi</span>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-v-accent transition-transform group-hover:-translate-y-0.5">
            <ArrowUp className="size-4" strokeWidth={2.4} />
          </span>
        </span>
        <span className="relative mt-auto inline-flex items-center gap-1.5 text-[15px] font-bold">
          Open the Package Builder
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" strokeWidth={2.2} />
        </span>
      </Link>

      <Link
        href="/agent-creation"
        className="v-rise-in group flex flex-col gap-6 rounded-[28px] border border-v-line bg-white p-7 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-v-fg hover:shadow-[0_24px_50px_-30px_rgba(20,22,26,.45)] sm:p-8"
        style={{ animationDelay: "0.08s" }}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-v-pale text-v-fg">
            <PenLine className="size-6" strokeWidth={1.8} />
          </span>
          <span className="rounded-full bg-v-pale px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted-2">
            Full control
          </span>
        </span>
        <span className="flex flex-col gap-2">
          <span className="text-[26px] font-extrabold tracking-[-.6px]">Start from scratch</span>
          <span className="text-[15px] font-light leading-relaxed text-v-muted-2">
            Write the prompt and greeting, choose the speech, AI and voice providers, and set the delivery yourself.
          </span>
        </span>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {SCRATCH_POINTS.map((p) => (
            <li key={p} className="flex items-center gap-2.5 text-[14px] text-v-body">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-v-pale">
                <Check className="size-3 text-v-accent" strokeWidth={3} />
              </span>
              {p}
            </li>
          ))}
        </ul>
        <span className="mt-auto inline-flex items-center gap-1.5 text-[15px] font-bold text-v-accent group-hover:text-v-accent-deep">
          Start from scratch
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" strokeWidth={2.2} />
        </span>
      </Link>
    </div>
  );
}
