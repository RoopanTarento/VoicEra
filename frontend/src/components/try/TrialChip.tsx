"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Monitor, PhoneCall } from "lucide-react";
import { TrialUsage } from "@/components/try/TrialUsage";
import type { TryAllowance } from "@/lib/api/try-agent";

/** Signed out: the free trial as a small pill in the top bar ("4 · 1 left"),
 * so it is always in sight without taking room on the page. Clicking it opens
 * the full breakdown in a dropdown; a click outside or Escape closes it. */
export function TrialChip({ allowance }: { allowance: TryAllowance }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { browser, phone } = allowance;
  const out = browser.left <= 0 && phone.left <= 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Free trial: ${browser.left} browser ${browser.left === 1 ? "test" : "tests"} and ${phone.left} phone ${phone.left === 1 ? "call" : "calls"} left`}
        className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[12.5px] font-semibold tabular-nums transition-colors ${
          open ? "border-v-accent bg-v-pale text-v-accent" : "border-v-line bg-white text-v-muted-2 hover:border-v-line-strong hover:text-v-fg"
        }`}
      >
        <span className="relative flex size-1.5" aria-hidden="true">
          <span className={`absolute inset-0 rounded-full ${out ? "bg-v-warning" : "bg-v-success animate-v-pulse motion-reduce:animate-none"}`} />
          <span className={`relative size-1.5 rounded-full ${out ? "bg-v-warning" : "bg-v-success"}`} />
        </span>
        <span className="flex items-center gap-1" title="Browser tests left">
          <Monitor className="size-3.5" strokeWidth={2} aria-hidden="true" />
          {browser.left}
        </span>
        <span className="text-v-line-strong" aria-hidden="true">
          ·
        </span>
        <span className="flex items-center gap-1" title="Phone calls left">
          <PhoneCall className="size-3.5" strokeWidth={2} aria-hidden="true" />
          {phone.left}
        </span>
        <span className="hidden sm:inline">left</span>
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.2} aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Your free trial"
          className="v-rise-in fixed inset-x-4 top-[72px] z-40 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px] rounded-[16px] border border-v-line bg-white shadow-[0_20px_48px_-20px_rgba(20,22,26,.35)]"
        >
          <TrialUsage allowance={allowance} stacked />
          <Link
            href="/signup"
            className="flex items-center justify-between gap-3 border-t border-v-line bg-v-pale/60 px-5 py-3 text-[13px] font-semibold text-v-accent transition-colors hover:bg-v-pale"
          >
            Sign up for 180 call minutes a day
            <ArrowRight className="size-3.5" strokeWidth={2.2} />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
