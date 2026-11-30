"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock3,
  Languages,
  Layers,
  ListChecks,
  PhoneCall,
  PlayCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { usePermissions } from "@/components/PermissionsProvider";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useWalkthrough } from "@/components/walkthrough";
import { getSandboxLimits, type SandboxLimits } from "@/lib/api/sandbox";
import { clearDemoDraft, readDemoDraft, saveTriedAgent } from "@/lib/api/try-agent";

const noSubscribe = () => () => {};

function untilReset(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "soon";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h ? `${h} h ${m} min` : `${m} min`;
}

function Meter({ used, limit }: { used: number; limit: number }) {
  const share = limit > 0 ? Math.min(1, used / limit) : 0;
  const tone = share >= 1 ? "bg-v-danger" : share >= 0.8 ? "bg-v-warn" : "bg-v-accent";
  return (
    <span className="mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-v-track" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}>
      <span className={`block h-full rounded-full ${tone}`} style={{ width: `${Math.max(share * 100, used > 0 ? 3 : 0)}%` }} />
    </span>
  );
}

function LimitCard({
  icon: Icon,
  label,
  value,
  unit,
  note,
  meter,
  wide = false,
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
  unit?: string;
  note: React.ReactNode;
  meter?: { used: number; limit: number; caption: string };
  wide?: boolean;
}) {
  return (
    <div className={`flex flex-col gap-3 rounded-v-xl border border-v-line bg-white p-5 shadow-[var(--v-shadow-card)] ${wide ? "md:col-span-2" : ""}`}>
      <span className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-dim">
        <Icon className="size-3.5 text-v-accent" strokeWidth={2} />
        {label}
      </span>
      <span className="flex items-baseline gap-1.5">
        <span className="text-[30px] font-extrabold leading-none tracking-[-.6px] text-v-fg">{value}</span>
        {unit ? <span className="text-[14px] font-medium text-v-muted-2">{unit}</span> : null}
      </span>
      {meter ? (
        <span className="flex flex-col gap-1.5">
          <Meter used={meter.used} limit={meter.limit} />
          <span className="text-[12.5px] font-medium text-v-body">{meter.caption}</span>
        </span>
      ) : null}
      <span className="text-[13px] font-light leading-relaxed text-v-muted-2">{note}</span>
    </div>
  );
}

/** Your sandbox: the usage limits, with this organisation's use today. The
 * first page after a first sign-in (?welcome=1), which then leads into the
 * tour and the first agent; reachable from the rail any time after. */
export default function SandboxPage() {
  const router = useRouter();
  const { session } = useAuth();
  const { can, loaded } = usePermissions();
  const { restart } = useWalkthrough();
  const welcome = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("welcome") === "1", () => false);
  const [limits, setLimits] = useState<SandboxLimits | null>(null);
  const [error, setError] = useState("");
  const [carried, setCarried] = useState<{ name?: string; error?: string } | null>(null);

  useEffect(() => {
    getSandboxLimits()
      .then(setLimits)
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your sandbox limits."));
  }, []);

  // The agent built on the public page before signing up moves in here.
  const carryTried = useRef(false);
  useEffect(() => {
    if (!loaded || !can("agents:write") || carryTried.current) return;
    const draft = readDemoDraft();
    if (!draft) return;
    carryTried.current = true;
    saveTriedAgent(draft)
      .then((saved) => {
        clearDemoDraft();
        setCarried({ name: saved.name });
        // The agent count (and anything else) now includes it.
        getSandboxLimits().then(setLimits).catch(() => {});
      })
      .catch((err: unknown) => setCarried({ error: err instanceof Error ? err.message : "Try again from Agents." }));
  }, [loaded, can]);

  function startTour() {
    restart();
    router.push("/dashboard");
  }

  const minutes = limits?.test_minutes;
  const minutesLeft = minutes ? Math.max(0, Math.round(minutes.limit - minutes.used)) : 0;

  return (
    <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-7 pb-20 animate-v-rise">
      <div className="flex flex-col gap-1.5">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-v-dim">
          Your sandbox{session?.orgName ? ` · ${session.orgName}` : ""}
        </span>
        <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-.7px] text-v-fg">
          {welcome ? "Welcome to your VoicEra sandbox" : "Your sandbox"}
        </h1>
        <p className="m-0 max-w-[70ch] text-[15px] font-light leading-relaxed text-v-muted-2">
          {welcome
            ? "Everything here is free while you build and test. Here's what your sandbox includes; a short tour and your first agent come next."
            : "What your organisation gets, and how much of it is used today."}
        </p>
      </div>

      {carried?.name ? (
        <div className="flex items-center gap-3 rounded-v-lg border border-v-line bg-white px-4 py-3 text-[14px]" role="status">
          <CheckCircle2 className="size-5 shrink-0 text-v-ok" strokeWidth={2} />
          <span>
            <span className="font-semibold">{carried.name}</span>, the agent you built before signing up, is in Agents.
          </span>
        </div>
      ) : carried?.error ? (
        <div className="rounded-v-lg border border-v-warn bg-v-warn-tint px-4 py-3 text-[13.5px] text-v-fg" role="status">
          Your demo agent isn&apos;t saved yet: {carried.error.slice(0, 200)} It&apos;s saved the next time you open Agents.
        </div>
      ) : null}

      {error ? (
        <div className="rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-sm text-v-danger">{error}</div>
      ) : !limits ? (
        <div className="flex min-h-[30vh] items-center justify-center gap-2 text-sm text-v-muted">
          <Spinner light={false} /> Loading your sandbox…
        </div>
      ) : !limits.enabled ? (
        <div className="rounded-v-xl border border-v-line bg-white p-6 text-[14.5px] text-v-muted-2">
          This server doesn&apos;t apply sandbox limits: build and call as much as your providers allow.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <LimitCard
            wide
            icon={Clock3}
            label="Test minutes"
            value={String(limits.test_minutes.limit)}
            unit="minutes a day"
            meter={{
              used: limits.test_minutes.used,
              limit: limits.test_minutes.limit,
              caption: `${limits.test_minutes.used} used today · ${minutesLeft} left`,
            }}
            note={`For your whole organisation, across browser, phone and campaign calls. Resets at midnight India time, in ${untilReset(limits.test_minutes.resets_at)}.`}
          />
          <LimitCard
            icon={PhoneCall}
            label="Calls at once"
            value={String(limits.concurrency.limit)}
            unit="simultaneous"
            meter={{ used: limits.concurrency.used, limit: limits.concurrency.limit, caption: `${limits.concurrency.used} running now` }}
            note="A new call waits for a free line when this many are running."
          />
          <LimitCard
            icon={Building2}
            label="Organisations"
            value={String(limits.organisations.limit)}
            unit="per IP address"
            meter={{
              used: limits.organisations.used,
              limit: limits.organisations.limit,
              caption: `${limits.organisations.used} of ${limits.organisations.limit} created from this network`,
            }}
            note="The IP address is recorded when an organisation signs up."
          />
          <LimitCard
            icon={Layers}
            label="Agents"
            value="No limit"
            note={`${limits.agents.used} ${limits.agents.used === 1 ? "agent" : "agents"} in this organisation so far.`}
          />
          <LimitCard
            icon={Languages}
            label="Languages"
            value={limits.languages}
            unit="languages"
            note="Including every scheduled Indian language."
          />
          <LimitCard
            wide
            icon={BookOpen}
            label="Knowledge base"
            value="No limit"
            unit="on documents"
            note={`English, text-based PDFs up to ${limits.knowledge_base.max_mb} MB each. PDFs of images, including scanned pages, aren't supported: there's no text to answer from.`}
          />
          <LimitCard
            icon={ListChecks}
            label="Contact lists"
            value={`${limits.contact_lists.max_mb} MB`}
            unit="per file"
            note={`CSV or Excel (${limits.contact_lists.formats.join(", ")}), one list per file.`}
          />
        </div>
      )}

      {welcome ? (
        <div className="flex flex-col gap-4 rounded-v-xl bg-v-fg px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="flex flex-col gap-1">
            <span className="text-[18px] font-semibold tracking-tight">Next: a 40-second tour, then your first agent</span>
            <span className="text-[13.5px] font-light text-white/70">You can come back to this page from Your sandbox in the rail.</span>
          </span>
          <span className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard" className="text-[14px] font-semibold text-v-blue-soft hover:text-white">
              Skip to Agents
            </Link>
            <Button onClick={startTour} className="!bg-white !text-v-fg hover:!bg-v-pale">
              <PlayCircle className="size-4" strokeWidth={2} />
              Take the tour
              <ArrowRight className="size-4" strokeWidth={2} />
            </Button>
          </span>
        </div>
      ) : null}
    </main>
  );
}
