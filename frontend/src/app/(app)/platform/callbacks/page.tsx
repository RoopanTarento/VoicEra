"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, PhoneCall, RefreshCw } from "lucide-react";
import { usePermissions } from "@/components/PermissionsProvider";
import { Spinner } from "@/components/ui/Spinner";
import {
  callbackSummary,
  exportCallbackRequests,
  listCallbackRequests,
  setCallbackStatus,
  type CallbackRequestRow,
  type CallbackStatus,
  type CallbackSummary,
} from "@/lib/api/callbacks";

const KIND_LABEL: Record<string, string> = { asr: "Speech recognition", tts: "Voice", llm: "Language model", telephony: "Telephony" };
const KIND_COLOR: Record<string, string> = { asr: "#1f4ee8", tts: "#0e9f6e", llm: "#7c3aed", telephony: "#d97706" };
const STATUSES: CallbackStatus[] = ["new", "contacted", "closed"];

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Platform admins: who asked for which provider (lead generation), with trends and an export. */
export default function CallbackRequestsPage() {
  const { can, loaded } = usePermissions();
  const allowed = can("platform:manage");
  const [summary, setSummary] = useState<CallbackSummary | null>(null);
  const [rows, setRows] = useState<CallbackRequestRow[]>([]);
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try {
      const [s, list] = await Promise.all([callbackSummary(), listCallbackRequests({ kind: kind || undefined, status: status || undefined })]);
      setSummary(s);
      setRows(list.items);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load callback requests.");
    } finally {
      setLoading(false);
    }
  }, [allowed, kind, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API when the filters change
    void load();
  }, [load]);

  async function download() {
    setExporting(true);
    try {
      const blob = await exportCallbackRequests();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `voicera-callback-requests-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't export.");
    } finally {
      setExporting(false);
    }
  }

  async function changeStatus(id: string, next: CallbackStatus) {
    setRows((r) => r.map((x) => (x.id === id ? { ...x, status: next } : x)));
    try {
      await setCallbackStatus(id, next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't update the status.");
      void load();
    }
  }

  const maxDay = useMemo(() => Math.max(1, ...(summary?.by_day ?? []).map((d) => d.count)), [summary]);
  const maxProvider = useMemo(() => Math.max(1, ...(summary?.by_provider ?? []).map((p) => p.count)), [summary]);

  if (loaded && !allowed) {
    return <main className="p-6 text-[14px] text-v-muted-2">Only platform admins can see callback requests.</main>;
  }

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-7 pb-16 animate-v-rise">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] text-v-accent">Platform · lead generation</span>
          <h1 className="m-0 text-[34px] font-extrabold leading-[1.05] tracking-[-1px]">Callback requests</h1>
          <p className="m-0 text-[14.5px] font-light text-v-muted-2">Sandbox organisations asking for a provider outside the fixed stack.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-full border border-v-line bg-white px-4 py-2.5 text-[13.5px] font-semibold text-v-muted-2 hover:text-v-fg">
            <RefreshCw className={`size-3.5 ${loading ? "animate-v-spin-fast" : ""}`} strokeWidth={2} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void download()}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-full bg-v-fg px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-v-accent disabled:opacity-60"
          >
            {exporting ? <Spinner /> : <Download className="size-4" strokeWidth={2} />}
            Export for Excel (CSV)
          </button>
        </div>
      </div>

      {error ? <div className="rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-sm text-v-danger">{error}</div> : null}

      {summary ? (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <div className="col-span-2 flex flex-col gap-1 rounded-[22px] bg-[linear-gradient(140deg,#14121a_0%,#172a7a_55%,#1f4ee8_100%)] p-5 text-white">
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-[#93b4ff]">All requests</span>
              <span className="text-[40px] font-extrabold leading-none tracking-[-1.2px]">{summary.total}</span>
              <span className="text-[13px] text-white/70">{summary.last_7_days} in the last 7 days</span>
            </div>
            {["asr", "tts", "llm", "telephony"].map((k) => (
              <div key={k} className="flex flex-col gap-1 rounded-[22px] border border-v-line bg-white p-5">
                <span className="flex items-center gap-2 text-[12.5px] font-semibold text-v-muted-2">
                  <span className="size-2 rounded-full" style={{ background: KIND_COLOR[k] }} />
                  {KIND_LABEL[k]}
                </span>
                <span className="text-[30px] font-extrabold leading-none tracking-[-.8px]">{summary.by_kind[k] ?? 0}</span>
              </div>
            ))}
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-4 rounded-[24px] border border-v-line bg-white p-6">
              <span className="text-[15px] font-bold">Requests per day · last 30 days</span>
              <div className="flex h-[150px] items-end gap-1" role="img" aria-label="Requests per day over the last 30 days">
                {summary.by_day.map((d) => (
                  <span key={d.date} className="group relative flex h-full flex-1 items-end">
                    <span
                      className="w-full rounded-t-[4px] bg-v-accent/80 transition-colors group-hover:bg-v-accent"
                      style={{ height: `${Math.max(d.count ? 6 : 2, (d.count / maxDay) * 100)}%`, opacity: d.count ? 1 : 0.25 }}
                    />
                    <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-v-fg px-2 py-0.5 text-[11px] text-white group-hover:block">
                      {d.date.slice(5)} · {d.count}
                    </span>
                  </span>
                ))}
              </div>
              <div className="flex justify-between text-[11.5px] text-v-muted">
                <span>{summary.by_day[0]?.date ?? ""}</span>
                <span>{summary.by_day.at(-1)?.date ?? ""}</span>
              </div>
            </div>
            <div className="flex flex-col gap-3 rounded-[24px] border border-v-line bg-white p-6">
              <span className="text-[15px] font-bold">Most requested providers</span>
              {summary.by_provider.length ? (
                summary.by_provider.slice(0, 8).map((p) => (
                  <div key={`${p.provider_id}-${p.kind}`} className="flex flex-col gap-1">
                    <span className="flex justify-between text-[13.5px]">
                      <span className="font-semibold">{p.provider_name}</span>
                      <span className="tabular-nums text-v-muted-2">{p.count}</span>
                    </span>
                    <span className="h-2 overflow-hidden rounded-full bg-v-track">
                      <span className="block h-full rounded-full" style={{ width: `${(p.count / maxProvider) * 100}%`, background: KIND_COLOR[p.kind] ?? "#1f4ee8" }} />
                    </span>
                  </div>
                ))
              ) : (
                <span className="text-[13.5px] text-v-muted-2">No requests yet.</span>
              )}
            </div>
          </section>
        </>
      ) : loading ? (
        <div className="flex items-center gap-2 text-sm text-v-muted">
          <Spinner light={false} /> Loading…
        </div>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-[15px] font-bold">Requests</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-full border border-v-line bg-white px-3 py-1.5 text-[13px]" aria-label="Kind">
            <option value="">All kinds</option>
            {Object.entries(KIND_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-full border border-v-line bg-white px-3 py-1.5 text-[13px]" aria-label="Status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto rounded-[20px] border border-v-line bg-white">
          <table className="w-full min-w-[820px] border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-v-line text-[11.5px] uppercase tracking-[.08em] text-v-muted">
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Organisation</th>
                <th className="px-4 py-3 font-semibold">Requested by</th>
                <th className="px-4 py-3 font-semibold">Provider</th>
                <th className="px-4 py-3 font-semibold">Note</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-v-line last:border-b-0 hover:bg-v-soft/40">
                  <td className="whitespace-nowrap px-4 py-3 text-v-muted-2">{when(r.created_at)}</td>
                  <td className="px-4 py-3 font-semibold">{r.org_name || r.org_id || "—"}</td>
                  <td className="px-4 py-3">{r.requested_by || "—"}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <span className="size-2 rounded-full" style={{ background: KIND_COLOR[r.kind] ?? "#1f4ee8" }} />
                      {r.provider_name}
                    </span>
                  </td>
                  <td className="max-w-[260px] px-4 py-3 text-v-muted-2">{r.note || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[12.5px]">{r.contact_phone_masked || "—"}</td>
                  <td className="px-4 py-3">
                    <select
                      value={r.status}
                      onChange={(e) => void changeStatus(r.id, e.target.value as CallbackStatus)}
                      className="rounded-full border border-v-line bg-white px-2.5 py-1 text-[12.5px]"
                      aria-label={`Status of ${r.provider_name} request`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s[0].toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {!rows.length && !loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-v-muted-2">
                    <PhoneCall className="mx-auto mb-2 size-5 text-v-muted" strokeWidth={1.8} />
                    No callback requests yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
