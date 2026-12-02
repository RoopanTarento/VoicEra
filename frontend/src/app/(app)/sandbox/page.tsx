"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock3,
  Hourglass,
  Languages,
  Layers,
  ListChecks,
  Megaphone,
  PhoneCall,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { usePermissions } from "@/components/PermissionsProvider";
import { Spinner } from "@/components/ui/Spinner";
import { useWalkthrough } from "@/components/walkthrough";
import { getSandboxLimits, type SandboxLimits } from "@/lib/api/sandbox";
import { claimBuiltAgents } from "@/lib/carry-agents";

const noSubscribe = () => () => {};

const BLUE = "#1f4ee8";
const AMBER = "#d97706";
const RED = "#dc2626";

function toneOf(share: number): string {
  return share >= 1 ? RED : share >= 0.8 ? AMBER : BLUE;
}

function untilReset(iso: string | undefined): string {
  if (!iso) return "midnight";
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "a moment";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h ? `${h} h ${m} min` : `${m} min`;
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Counts up to ``value`` once, so the numbers arrive with the rings. */
function useCountUp(value: number, ms = 1200): number {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let reduce = false;
    try {
      reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      /* ignore */
    }
    if (reduce || value === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- jump straight to the value
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(value * e);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** A ring that draws in to ``used / limit``: blue, amber from 80 %, red when full. */
function Ring({
  used,
  limit,
  size,
  stroke,
  dark = false,
  showRemaining = false,
}: {
  used: number;
  limit: number;
  size: number;
  stroke: number;
  dark?: boolean;
  /** Draw what's left instead of what's used (the hero ring). */
  showRemaining?: boolean;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = limit > 0 ? Math.min(1, used / limit) : 0;
  const drawn = showRemaining ? 1 - share : Math.max(share, used > 0 ? 0.02 : 0);
  const color = dark ? (share >= 0.8 ? toneOf(share) : "#ffffff") : toneOf(share);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="block">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? "rgba(255,255,255,.14)" : "#eef1f8"} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="v-ring-draw"
        style={{
          strokeDasharray: c,
          strokeDashoffset: c * (1 - drawn),
          ["--v-ring-c" as string]: c,
          filter: dark ? "drop-shadow(0 0 10px rgba(156,192,255,.55))" : undefined,
        }}
      />
    </svg>
  );
}

/** One of today's meters on the dark panel. */
function TodayGauge({ icon: Icon, label, used, limit, unit, note }: {
  icon: typeof Clock3;
  label: string;
  used: number;
  limit: number;
  unit: string;
  note: string;
}) {
  const shown = useCountUp(used);
  const share = limit > 0 ? used / limit : 0;
  const left = Math.max(0, limit - used);
  return (
    <div className="flex items-center gap-5 rounded-[22px] border border-white/12 bg-white/[.05] p-4 backdrop-blur sm:p-5">
      <div className="relative shrink-0">
        <Ring used={used} limit={limit} size={104} stroke={10} dark />
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="text-[26px] font-extrabold tabular-nums tracking-[-.8px]">{fmt(Math.round(shown * 10) / 10)}</span>
          <span className="mt-1 font-mono text-[11px] font-semibold text-white/60">/ {limit}</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-[#93b4ff]">
          <Icon className="size-3.5" strokeWidth={2} />
          {label}
        </span>
        <span className="text-[19px] font-bold tracking-[-.3px]" style={{ color: share >= 0.8 ? toneOf(share) : undefined }}>
          {share >= 1 ? "All used" : `${fmt(Math.round(left * 10) / 10)} ${unit} left`}
        </span>
        <span className="text-[13px] font-light leading-snug text-white/65">{note}</span>
      </div>
    </div>
  );
}

/** A used/limit card for the organisation row: number, pips, note. */
function PipCard({ icon: Icon, label, used, limit, note, delay }: {
  icon: typeof Clock3;
  label: string;
  used: number;
  limit: number;
  note: string;
  delay: string;
}) {
  const full = used >= limit;
  return (
    <article
      className="v-rise-in flex flex-col gap-4 rounded-[24px] border border-v-line bg-white p-6 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_20px_44px_-26px_rgba(31,78,232,.45)]"
      style={{ animationDelay: delay }}
    >
      <span className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted">
        <Icon className="size-3.5 text-v-accent" strokeWidth={2} />
        {label}
      </span>
      <span className="flex items-baseline gap-1.5">
        <span className="text-[44px] font-extrabold leading-none tracking-[-1.4px]">{used}</span>
        <span className="text-[18px] font-semibold text-v-muted">/ {limit}</span>
      </span>
      <span className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, limit)}, minmax(0, 1fr))` }} aria-hidden="true">
        {Array.from({ length: Math.max(1, limit) }, (_, i) => (
          <span key={i} className="h-3 rounded-full" style={{ background: i < used ? (full ? RED : BLUE) : "#eef1f8" }} />
        ))}
      </span>
      <span className="text-[13.5px] leading-relaxed text-v-muted-2">{note}</span>
    </article>
  );
}

function RuleTile({ icon: Icon, value, note, delay }: { icon: typeof Clock3; value: string; note: string; delay: string }) {
  return (
    <div
      className="v-rise-in flex flex-col gap-2.5 rounded-[20px] border border-v-line bg-white p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_18px_40px_-26px_rgba(31,78,232,.45)]"
      style={{ animationDelay: delay }}
    >
      <span className="flex size-10 items-center justify-center rounded-[12px] bg-v-pale text-v-accent">
        <Icon className="size-[19px]" strokeWidth={1.9} />
      </span>
      <span className="text-[24px] font-extrabold tracking-[-.6px]">{value}</span>
      <span className="text-[13px] leading-snug text-v-muted-2">{note}</span>
    </div>
  );
}

/** Your sandbox: today's usage as a live dashboard, the organisation's
 * limits, and the per-call and per-file rules. The first page after a first
 * sign-in (?welcome=1), which then offers the tour; in the rail after that. */
export default function SandboxPage() {
  const router = useRouter();
  const { session } = useAuth();
  const { can, loaded } = usePermissions();
  const { restart } = useWalkthrough();
  const welcome = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("welcome") === "1", () => false);
  const [limits, setLimits] = useState<SandboxLimits | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [carried, setCarried] = useState<string[] | null>(null);

  function load() {
    setRefreshing(true);
    getSandboxLimits()
      .then((l) => {
        setLimits(l);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your sandbox limits."))
      .finally(() => setRefreshing(false));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API, then every 30 s
    load();
    // Live-ish: today's numbers move while calls run.
    const id = window.setInterval(load, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // The agents built before signing up move in here.
  const carryTried = useRef(false);
  useEffect(() => {
    if (!loaded || !can("agents:write") || carryTried.current) return;
    carryTried.current = true;
    claimBuiltAgents()
      .then(({ saved }) => {
        if (!saved.length) return;
        setCarried(saved);
        load();
      })
      .catch(() => {});
  }, [loaded, can]);

  function startTour() {
    restart();
    router.push("/dashboard");
  }

  const minutes = limits?.test_minutes;
  const heroShown = useCountUp(minutes ? Math.max(0, minutes.limit - minutes.used) : 0, 1400);
  const phone = limits?.phone_minutes;
  const campaigns = limits?.campaigns;
  const callMin = limits?.call_max_seconds ? Math.round(limits.call_max_seconds / 60) : 3;

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-8 pb-28 animate-v-rise">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] text-v-accent">
            Your sandbox{session?.orgName ? ` · ${session.orgName}` : ""}
          </span>
          <h1 className="m-0 text-[34px] font-extrabold leading-[1.05] tracking-[-1px] text-v-fg sm:text-[40px]">Usage and limits</h1>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 rounded-full border border-v-line bg-white px-4 py-2 text-[13px] font-semibold text-v-muted-2 transition-colors hover:text-v-fg"
        >
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-v-spin-fast" : ""}`} strokeWidth={2} />
          Refresh
        </button>
      </div>

      {carried?.length ? (
        <div className="v-rise-in flex items-center gap-3 rounded-[18px] border border-[#bfe8d6] bg-[#effbf5] px-5 py-3.5 text-[14px]" role="status">
          <CheckCircle2 className="size-5 shrink-0 text-[#047857]" strokeWidth={2} />
          <span>
            {carried.length === 1 ? (
              <>
                <span className="font-semibold">{carried[0]}</span>, the agent you built before signing up, is in Agents.
              </>
            ) : (
              <>
                <span className="font-semibold">{carried.length} agents</span> you built before signing up are in Agents.
              </>
            )}
          </span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-sm text-v-danger">{error}</div>
      ) : !limits ? (
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-v-muted">
          <Spinner light={false} /> Loading your sandbox…
        </div>
      ) : !limits.enabled ? (
        <div className="rounded-[24px] border border-v-line bg-white p-6 text-[14.5px] text-v-muted-2">
          This server doesn&apos;t apply sandbox limits: build and call as much as your providers allow.
        </div>
      ) : (
        <>
          {/* Today: the live dashboard. */}
          <section
            aria-label="Today"
            className="v-rise-in relative overflow-hidden rounded-[32px] bg-[linear-gradient(140deg,#14121a_0%,#172a7a_45%,#1f4ee8_85%,#4f8cff_120%)] p-6 text-white shadow-[0_40px_90px_-50px_rgba(31,78,232,.9)] sm:p-9"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-52 size-[560px] rounded-full bg-[radial-gradient(circle,rgba(96,165,250,.5),transparent_65%)] animate-v-drift" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-64 -left-40 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(20,18,26,.75),transparent_70%)] animate-v-drift-rev" />
            <span aria-hidden="true" className="v-dotgrid-light pointer-events-none absolute inset-0" />

            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[.16em]">
                <span className="size-2 rounded-full bg-[#34d399] animate-v-live" aria-hidden="true" />
                Today · live
              </span>
              <span className="inline-flex items-center gap-2 text-[13px] text-white/75">
                <Hourglass className="size-3.5" strokeWidth={2} />
                Resets at midnight India time · in {untilReset(minutes?.resets_at)}
              </span>
            </div>

            <div className="relative mt-7 grid grid-cols-1 items-center gap-8 lg:grid-cols-[auto_minmax(0,1fr)]">
              <div className="relative mx-auto size-[260px] shrink-0">
                <span aria-hidden="true" className="absolute inset-[-12px] rounded-full border border-dashed border-white/20 animate-[v-spin_40s_linear_infinite] motion-reduce:animate-none" />
                <Ring used={minutes!.used} limit={minutes!.limit} size={260} stroke={16} dark showRemaining />
                <span className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-[10.5px] uppercase tracking-[.16em] text-white/65">Left today</span>
                  <span className="text-[60px] font-extrabold leading-none tabular-nums tracking-[-2px]">{Math.round(heroShown)}</span>
                  <span className="text-[14px] font-medium text-white/75">call minutes</span>
                  <span className="mt-3 rounded-full bg-white/12 px-3 py-1 font-mono text-[12.5px] font-semibold tabular-nums">
                    {fmt(minutes!.used)} / {minutes!.limit} used
                  </span>
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {phone ? (
                  <TodayGauge
                    icon={PhoneCall}
                    label="Phone minutes"
                    used={phone.used}
                    limit={phone.limit}
                    unit="min"
                    note={`Your agent calls an Indian mobile. ${callMin} minutes a call at most.`}
                  />
                ) : null}
                <TodayGauge
                  icon={Activity}
                  label="Calls at once"
                  used={limits.concurrency.used}
                  limit={limits.concurrency.limit}
                  unit={limits.concurrency.limit - limits.concurrency.used === 1 ? "line" : "lines"}
                  note={`A new call is refused while ${limits.concurrency.limit} are running. Campaigns wait for a free line.`}
                />
                <TodayGauge
                  icon={Clock3}
                  label="Call minutes"
                  used={minutes!.used}
                  limit={minutes!.limit}
                  unit="min"
                  note="Browser, phone and campaign calls together, for your whole organisation."
                />
              </div>
            </div>
          </section>

          <section aria-label="Your organisation" className="flex flex-col gap-4">
            <h2 className="m-0 text-[22px] font-bold tracking-[-.4px]">Your organisation</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <PipCard
                icon={Building2}
                label="Organisations from your network"
                used={limits.organisations.used}
                limit={limits.organisations.limit}
                note={
                  limits.organisations.used >= limits.organisations.limit
                    ? "This network has made both. New people from it join by invite."
                    : "Counted by the network you signed up from."
                }
                delay="0.05s"
              />
              {campaigns ? (
                <PipCard
                  icon={Megaphone}
                  label="Campaigns running"
                  used={campaigns.running}
                  limit={campaigns.limit}
                  note={`One at a time, up to ${campaigns.max_numbers} numbers each.`}
                  delay="0.1s"
                />
              ) : null}
              <article
                className="v-rise-in flex flex-col gap-4 rounded-[24px] border border-v-line bg-white p-6 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_20px_44px_-26px_rgba(31,78,232,.45)]"
                style={{ animationDelay: "0.15s" }}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted">
                    <Layers className="size-3.5 text-v-accent" strokeWidth={2} />
                    Agents
                  </span>
                  <span className="rounded-full bg-[#e9fbf3] px-2.5 py-1 text-[12px] font-bold text-[#047857]">No limit</span>
                </span>
                <span className="flex items-baseline gap-2">
                  <span className="text-[44px] font-extrabold leading-none tracking-[-1.4px]">{limits.agents.used}</span>
                  <span className="text-[15px] font-medium text-v-muted-2">{limits.agents.used === 1 ? "agent" : "agents"} so far</span>
                </span>
                <Link href="/new-agent" className="mt-auto inline-flex items-center gap-1.5 text-[14px] font-semibold text-v-accent hover:text-v-accent-deep">
                  Build another
                  <ArrowRight className="size-4" strokeWidth={2} />
                </Link>
              </article>
            </div>
          </section>

          <section aria-label="Built into every call and file" className="flex flex-col gap-4">
            <h2 className="m-0 text-[22px] font-bold tracking-[-.4px]">Built into every call and file</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
              <RuleTile icon={Hourglass} value={`${callMin} min`} note="Longest call; it ends on its own" delay="0.05s" />
              <RuleTile icon={Megaphone} value={`${campaigns?.max_numbers ?? 10} numbers`} note="Per campaign" delay="0.1s" />
              <RuleTile icon={ListChecks} value={`${limits.contact_lists.max_mb} MB`} note="Contact lists, CSV or Excel" delay="0.15s" />
              <RuleTile icon={BookOpen} value={`${limits.knowledge_base.max_mb} MB`} note="Knowledge PDFs, English text only" delay="0.2s" />
              <RuleTile icon={Languages} value={limits.languages} note="Languages, every scheduled one" delay="0.25s" />
            </div>
          </section>
        </>
      )}

      {welcome ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
          <div className="v-rise-in pointer-events-auto flex flex-wrap items-center gap-4 rounded-full bg-v-fg py-2 pl-5 pr-2 text-white shadow-[0_24px_60px_-20px_rgba(20,18,26,.7)]">
            <span className="text-[14px] font-medium">Next: a 40-second tour, then your first agent</span>
            <Link href="/dashboard" className="text-[13.5px] font-semibold text-[#bcd0ff] hover:text-white">
              Skip to Agents
            </Link>
            <button
              type="button"
              onClick={startTour}
              className="v-shine inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-v-fg transition-colors hover:bg-v-pale"
            >
              <PlayCircle className="size-4 text-v-accent" strokeWidth={2} />
              Take the tour
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
