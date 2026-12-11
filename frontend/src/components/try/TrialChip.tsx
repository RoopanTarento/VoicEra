"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Monitor, Smartphone } from "lucide-react";
import { untilLabel } from "@/components/try/TrialUsage";
import type { TryAllowance } from "@/lib/api/try-agent";

/** Above this many, a count reads better than a row of bars. */
const MAX_TICKS = 6;

/** One small bar per free try: blue while it's still there, grey once used.
 * No limit, or a large one, shows as words instead. */
function Ticks({ left, limit, size = "sm" }: { left: number | null; limit: number | null; size?: "sm" | "md" }) {
  if (limit === null || left === null || limit > MAX_TICKS) {
    return (
      <span className={`tabular-nums text-v-muted-2 ${size === "sm" ? "text-[12px]" : "text-[12.5px]"}`} aria-hidden="true">
        {limit === null || left === null ? "No limit" : `${left} left`}
      </span>
    );
  }
  const dims = size === "sm" ? "h-[10px] w-[5px] rounded-[1.5px]" : "h-[16px] w-[7px] rounded-[2px]";
  return (
    <span className={`flex items-center ${size === "sm" ? "gap-[2.5px]" : "gap-[3px]"}`} aria-hidden="true">
      {Array.from({ length: limit }, (_, i) => (
        <span key={i} className={`${dims} transition-colors duration-300 ${i < left ? "bg-v-accent" : "bg-v-line-strong/70"}`} />
      ))}
    </span>
  );
}

/** Signed out: the sandbox limits as a quiet pill in the top bar, one tick per try
 * left, so it is always in sight without taking room on the page. Clicking it
 * opens the breakdown in a dropdown; a click outside or Escape closes it. */
export function TrialChip({ allowance }: { allowance: TryAllowance }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { browser, phone } = allowance;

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

  const rows = [
    {
      key: "browser",
      icon: Monitor,
      label: "Browser tests",
      note: browser.left === null || browser.left > 0 ? "Talk to your agent in this tab" : `More in ${untilLabel(browser.resets_at)}`,
      left: browser.left,
      limit: browser.limit,
    },
    {
      key: "phone",
      icon: Smartphone,
      label: "Phone call",
      note: phone.left > 0 ? "Your agent rings your mobile" : "Used. Sign up to keep calling",
      left: phone.left,
      limit: phone.limit,
    },
  ];

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Sandbox limits: ${browser.limit === null ? "no limit on" : `${browser.left} of ${browser.limit}`} browser tests and ${phone.left} of ${phone.limit} phone calls left`}
        className={`inline-flex h-9 items-center gap-3 rounded-full border bg-white pl-3.5 pr-3 text-[13px] font-medium text-v-fg transition-[border-color,box-shadow] ${
          open ? "border-v-fg/25 shadow-[0_0_0_3px_rgba(20,22,26,.05)]" : "border-v-line hover:border-v-line-strong"
        }`}
      >
        <span className="hidden sm:inline">Sandbox limits</span>
        <span className="hidden h-4 w-px bg-v-line sm:block" aria-hidden="true" />
        <span className="flex items-center gap-1.5">
          <Monitor className="size-[13px] text-v-muted" strokeWidth={2} aria-hidden="true" />
          <Ticks left={browser.left} limit={browser.limit} />
        </span>
        <span className="flex items-center gap-1.5">
          <Smartphone className="size-[13px] text-v-muted" strokeWidth={2} aria-hidden="true" />
          <Ticks left={phone.left} limit={phone.limit} />
        </span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Your sandbox limits"
          className="v-rise-in fixed inset-x-4 top-[72px] z-40 overflow-hidden rounded-[14px] border border-v-line bg-white shadow-[0_1px_2px_rgba(20,22,26,.04),0_24px_56px_-24px_rgba(20,22,26,.4)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[330px]"
        >
          <div className="px-5 pb-1 pt-4">
            <p className="m-0 text-[14px] font-semibold text-v-fg">Your sandbox limits</p>
            <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-v-muted">No account needed. Each test builds a fresh agent.</p>
          </div>

          <ul className="m-0 list-none px-2 py-2">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center gap-3 rounded-[10px] px-3 py-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-v-soft text-v-muted-2">
                  <r.icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13.5px] font-medium text-v-fg">{r.label}</span>
                  <span className={`truncate text-[12px] ${r.left === null || r.left > 0 ? "text-v-muted" : "text-v-warning-deep"}`}>{r.note}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {r.limit !== null && r.limit <= MAX_TICKS ? <Ticks left={r.left} limit={r.limit} size="md" /> : null}
                  <span className="text-[11.5px] tabular-nums text-v-muted">{r.limit === null ? "No limit" : `${r.left} of ${r.limit} left`}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="border-t border-v-line p-3">
            <Link
              href="/signup"
              className="group flex items-center justify-between gap-3 rounded-[10px] px-3 py-2.5 transition-colors hover:bg-v-soft"
            >
              <span className="flex flex-col">
                <span className="text-[13.5px] font-semibold text-v-fg">Sign up free</span>
                <span className="text-[12px] text-v-muted">180 browser + 60 phone minutes a day</span>
              </span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-v-accent text-white transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="size-4" strokeWidth={2.2} />
              </span>
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
