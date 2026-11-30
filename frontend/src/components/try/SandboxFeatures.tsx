"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { SANDBOX_FEATURES } from "@/lib/sandbox-features";

const SHOWN_KEY = "voicera.sandboxFeaturesShown";

/** True the first time this browser finishes building an agent (then never again). */
export function firstAgentBuilt(): boolean {
  try {
    if (localStorage.getItem(SHOWN_KEY) === "1") return false;
    localStorage.setItem(SHOWN_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/** Shown once, over "Your agent is ready", after a visitor's first free agent:
 * what signing up adds. "Test my agent" closes it, so the flow carries on. */
export function SandboxFeatures({ agentName, onClose }: { agentName: string; onClose: () => void }) {
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--v-overlay)] p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sandbox-features-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-v-rise relative flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-y-auto rounded-t-[24px] bg-white sm:rounded-[24px]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full text-v-muted-2 hover:bg-v-soft hover:text-v-fg"
        >
          <X className="size-4" strokeWidth={2} />
        </button>
        <div className="flex flex-col gap-2 px-6 pb-2 pt-7 sm:px-8 sm:pt-8">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-accent">Your first agent is built</span>
          <h2 id="sandbox-features-title" className="m-0 pr-8 text-[24px] font-semibold leading-tight tracking-tight sm:text-[26px]">
            Test it now. When it&apos;s right, your free sandbox is ready for it.
          </h2>
          <p className="m-0 text-[14px] text-v-muted-2">
            Sign up and <span className="font-medium text-v-fg">{agentName}</span> moves into your sandbox, with:
          </p>
        </div>
        <ul className="m-0 grid list-none grid-cols-1 gap-2 px-6 py-4 sm:grid-cols-2 sm:px-8">
          {SANDBOX_FEATURES.map((f) => (
            <li key={f.title} className="flex items-start gap-3 rounded-v-lg bg-v-pale px-3.5 py-3">
              <f.icon className="mt-0.5 size-4 shrink-0 text-v-accent" strokeWidth={2} />
              <span className="flex flex-col gap-0.5">
                <span className="text-[14px] font-semibold leading-snug">{f.title}</span>
                <span className="text-[12.5px] leading-snug text-v-muted-2">{f.note}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col-reverse gap-3 border-t border-v-line px-6 py-5 sm:flex-row sm:items-center sm:justify-end sm:px-8">
          <Link href="/signup" className="text-center text-[14.5px] font-semibold text-v-accent hover:text-v-accent-deep sm:mr-auto">
            Sign up free
          </Link>
          <button
            ref={primary}
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-v-md bg-v-fg px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-v-accent"
          >
            Test my agent
          </button>
        </div>
      </div>
    </div>
  );
}
