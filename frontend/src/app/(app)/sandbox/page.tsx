"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Building2, CheckCircle2, Clock3, Layers, Megaphone, PhoneCall, PlayCircle, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { usePermissions } from "@/components/PermissionsProvider";
import { Spinner } from "@/components/ui/Spinner";
import { useWalkthrough } from "@/components/walkthrough";
import { UsageMeter, untilLabel } from "@/components/try/TrialUsage";
import { getSandboxLimits, type SandboxLimits } from "@/lib/api/sandbox";
import { claimBuiltAgents } from "@/lib/carry-agents";

const noSubscribe = () => () => {};

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function clock(d: Date | null): string {
  return d ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";
}

/** One usage figure: used / limit, a thin meter, and what's left. */
function UsageCard({
  icon: Icon,
  label,
  used,
  limit,
  unit,
  note,
}: {
  icon: typeof Clock3;
  label: string;
  used: number;
  limit: number;
  unit?: string;
  note: string;
}) {
  const left = Math.max(0, limit - used);
  const full = used >= limit;
  return (
    <article className="v-rise-in flex flex-col gap-3 rounded-[14px] border border-v-line bg-white p-5">
      <span className="flex items-center gap-2 text-[13px] font-semibold text-v-muted-2">
        <Icon className="size-4 text-v-accent" strokeWidth={2} />
        {label}
      </span>
      <span className="flex items-baseline gap-1.5">
        <span className="text-[30px] font-semibold leading-none tracking-[-.6px] tabular-nums">{fmt(used)}</span>
        <span className="text-[15px] font-medium text-v-muted tabular-nums">
          / {limit}
          {unit ? ` ${unit}` : ""}
        </span>
      </span>
      <UsageMeter used={used} limit={limit} />
      <span className="flex items-center justify-between gap-3 text-[12.5px]">
        <span className="text-v-muted">{note}</span>
        <span className={`shrink-0 font-semibold tabular-nums ${full ? "text-[#c2410c]" : "text-v-muted-2"}`}>
          {full ? "Limit reached" : `${fmt(Math.round(left * 10) / 10)}${unit ? ` ${unit}` : ""} left`}
        </span>
      </span>
    </article>
  );
}

/** Your sandbox: today's usage, the organisation's limits, and every limit in
 * one table. The first page after a first sign-in (?welcome=1), which then
 * offers the tour; in the rail after that. */
export default function SandboxPage() {
  const router = useRouter();
  const { session } = useAuth();
  const { can, loaded } = usePermissions();
  const { restart } = useWalkthrough();
  const welcome = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("welcome") === "1", () => false);
  const [limits, setLimits] = useState<SandboxLimits | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [carried, setCarried] = useState<string[] | null>(null);

  function load() {
    setRefreshing(true);
    getSandboxLimits()
      .then((l) => {
        setLimits(l);
        setError("");
        setUpdated(new Date());
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your sandbox limits."))
      .finally(() => setRefreshing(false));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API, then every 30 s
    load();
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
  const phone = limits?.phone_minutes;
  const campaigns = limits?.campaigns;
  const callMin = limits?.call_max_seconds ? Math.round(limits.call_max_seconds / 60) : 3;

  const table: [string, string][] = limits
    ? [
        ["Call minutes a day", `${limits.test_minutes.limit} minutes, for the whole organisation`],
        ...(phone ? ([["Phone minutes a day", `${phone.limit} minutes, to Indian mobile numbers`]] as [string, string][]) : []),
        ["Calls at once", `${limits.concurrency.limit}`],
        ["Longest call", `${callMin} minutes; the call ends on its own`],
        ["Campaigns", campaigns ? `${campaigns.limit} at a time, up to ${campaigns.max_numbers} numbers each` : "—"],
        ["Organisations per network", `${limits.organisations.limit}`],
        ["Agents", "No limit"],
        ["Knowledge base", `English, text-based PDFs, up to ${limits.knowledge_base.max_mb} MB each`],
        ["Contact lists", `${limits.contact_lists.formats.join(", ")} files, up to ${limits.contact_lists.max_mb} MB`],
        ["Languages", `${limits.languages}, including every scheduled Indian language`],
      ]
    : [];

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-8 pb-28 animate-v-rise">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-v-line pb-6">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-v-accent">Your sandbox{session?.orgName ? ` · ${session.orgName}` : ""}</span>
          <h1 className="m-0 text-[30px] font-semibold leading-tight tracking-[-.6px] text-v-fg">Usage and limits</h1>
          <p className="m-0 text-[14px] text-v-muted-2">What your organisation can use, and how much of it is used today.</p>
        </div>
        <div className="flex items-center gap-3 text-[12.5px] text-v-muted">
          {updated ? <span>Updated {clock(updated)}</span> : null}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-[8px] border border-v-line-strong bg-white px-3 py-1.5 text-[13px] font-semibold text-v-muted-2 transition-colors hover:text-v-fg"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-v-spin-fast" : ""}`} strokeWidth={2} />
            Refresh
          </button>
        </div>
      </div>

      {carried?.length ? (
        <div className="flex items-center gap-3 rounded-[12px] border border-v-line bg-white px-4 py-3 text-[14px]" role="status">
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
          <Link href="/dashboard" className="ml-auto shrink-0 text-[13.5px] font-semibold text-v-accent hover:text-v-accent-deep">
            Open Agents
          </Link>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-sm text-v-danger">{error}</div>
      ) : !limits ? (
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-v-muted">
          <Spinner light={false} /> Loading your sandbox…
        </div>
      ) : !limits.enabled ? (
        <div className="rounded-[14px] border border-v-line bg-white p-6 text-[14.5px] text-v-muted-2">
          This server doesn&apos;t apply sandbox limits: build and call as much as your providers allow.
        </div>
      ) : (
        <>
          <section aria-label="Today" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="m-0 text-[17px] font-semibold">Today</h2>
              <span className="text-[12.5px] text-v-muted">Resets at midnight India time · in {untilLabel(minutes?.resets_at)}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <UsageCard icon={Clock3} label="Call minutes" used={minutes!.used} limit={minutes!.limit} unit="min" note="Browser, phone and campaigns" />
              {phone ? (
                <UsageCard icon={PhoneCall} label="Phone minutes" used={phone.used} limit={phone.limit} unit="min" note="Calls to Indian mobiles" />
              ) : null}
              <UsageCard
                icon={Activity}
                label="Calls running now"
                used={limits.concurrency.used}
                limit={limits.concurrency.limit}
                note="More are refused until one ends"
              />
            </div>
          </section>

          <section aria-label="Your organisation" className="flex flex-col gap-3">
            <h2 className="m-0 text-[17px] font-semibold">Your organisation</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <UsageCard
                icon={Building2}
                label="Organisations from your network"
                used={limits.organisations.used}
                limit={limits.organisations.limit}
                note="Counted at sign-up"
              />
              {campaigns ? (
                <UsageCard icon={Megaphone} label="Campaigns running" used={campaigns.running} limit={campaigns.limit} note={`Up to ${campaigns.max_numbers} numbers each`} />
              ) : null}
              <article className="v-rise-in flex flex-col gap-3 rounded-[14px] border border-v-line bg-white p-5">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-v-muted-2">
                  <Layers className="size-4 text-v-accent" strokeWidth={2} />
                  Agents
                </span>
                <span className="flex items-baseline gap-1.5">
                  <span className="text-[30px] font-semibold leading-none tracking-[-.6px] tabular-nums">{limits.agents.used}</span>
                  <span className="text-[15px] font-medium text-v-muted">· no limit</span>
                </span>
                <span className="h-1.5" aria-hidden="true" />
                <Link href="/new-agent" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-v-accent hover:text-v-accent-deep">
                  Build another agent
                  <ArrowRight className="size-3.5" strokeWidth={2.2} />
                </Link>
              </article>
            </div>
          </section>

          <section aria-label="Every sandbox limit" className="flex flex-col gap-3">
            <h2 className="m-0 text-[17px] font-semibold">Every sandbox limit</h2>
            <div className="overflow-hidden rounded-[14px] border border-v-line bg-white">
              <table className="w-full border-collapse text-left text-[14px]">
                <tbody>
                  {table.map(([k, v]) => (
                    <tr key={k} className="border-b border-v-line last:border-b-0">
                      <th scope="row" className="w-[38%] px-5 py-3 font-medium text-v-muted-2">
                        {k}
                      </th>
                      <td className="px-5 py-3 text-v-fg">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {welcome ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
          <div className="v-rise-in pointer-events-auto flex flex-wrap items-center gap-4 rounded-[14px] border border-v-line bg-white py-2.5 pl-5 pr-2.5 shadow-[0_16px_40px_-16px_rgba(20,22,26,.35)]">
            <span className="text-[14px] font-medium">Next: a 40-second tour of your workspace</span>
            <Link href="/dashboard" className="text-[13.5px] font-semibold text-v-muted-2 hover:text-v-fg">
              Skip to Agents
            </Link>
            <button
              type="button"
              onClick={startTour}
              className="inline-flex items-center gap-2 rounded-[10px] bg-v-accent px-4 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-v-accent-deep"
            >
              <PlayCircle className="size-4" strokeWidth={2} />
              Take the tour
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
