"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, PhoneCall, RefreshCw } from "lucide-react";
import { usePermissions } from "@/components/PermissionsProvider";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import {
  EmptyState,
  ErrorBanner,
  Loading,
  SecureHeader,
  SectionTitle,
  TableShell,
  Td,
  Th,
  errorText,
  formatWhen,
} from "@/components/secure/shared";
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
const STATUSES: CallbackStatus[] = ["new", "contacted", "closed"];
const label = (s: string) => s[0].toUpperCase() + s.slice(1);

function Stat({ title, value }: { title: string; value: number }) {
  return (
    <div className="flex flex-col gap-1 rounded-v-md border border-v-line bg-white px-4 py-3.5">
      <span className="font-mono text-[10px] uppercase tracking-[.14em] text-v-muted">{title}</span>
      <span className="text-[26px] font-semibold leading-tight tracking-tight tabular-nums">{value}</span>
    </div>
  );
}

/** Platform admins: which sandbox organisations asked about which providers
 * (lead generation), with trends, a status per request and a CSV export. */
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
    try {
      const [s, list] = await Promise.all([callbackSummary(), listCallbackRequests({ kind: kind || undefined, status: status || undefined })]);
      setSummary(s);
      setRows(list.items);
      setError("");
    } catch (err) {
      setError(errorText(err, "Couldn't load demo requests."));
    } finally {
      setLoading(false);
    }
  }, [allowed, kind, status]);

  useEffect(() => {
    // Fetch on mount and filter change; state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function download() {
    setExporting(true);
    try {
      const blob = await exportCallbackRequests();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `voicera-demo-requests-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorText(err, "Couldn't export."));
    } finally {
      setExporting(false);
    }
  }

  async function changeStatus(id: string, next: CallbackStatus) {
    setRows((r) => r.map((x) => (x.id === id ? { ...x, status: next } : x)));
    try {
      await setCallbackStatus(id, next);
    } catch (err) {
      setError(errorText(err, "Couldn't update the status."));
      void load();
    }
  }

  const maxDay = useMemo(() => Math.max(1, ...(summary?.by_day ?? []).map((d) => d.count)), [summary]);
  const maxProvider = useMemo(() => Math.max(1, ...(summary?.by_provider ?? []).map((p) => p.count)), [summary]);

  if (loaded && !allowed) {
    return (
      <main className="flex w-full flex-col gap-6">
        <SecureHeader title="Demo requests" description="Sandbox organisations asking for a demo of a provider outside the fixed stack." />
        <EmptyState icon={<PhoneCall className="size-8" strokeWidth={1.5} />} title="Platform admins only" body="This area is for the VoicEra platform team." />
      </main>
    );
  }

  return (
    <main className="flex w-full flex-col gap-6">
      <SecureHeader
        title="Demo requests"
        description="Sandbox organisations asking for a demo of a speech, voice, language model or telephony provider outside the fixed stack. Phone numbers are stored masked."
        actions={
          <>
            <Button variant="outline" onClick={() => void load()}>
              <RefreshCw className="size-4" strokeWidth={1.9} />
              Refresh
            </Button>
            <Button onClick={() => void download()} disabled={exporting}>
              {exporting ? <Spinner /> : <Download className="size-4" strokeWidth={1.9} />}
              Export for Excel (CSV)
            </Button>
          </>
        }
      />
      {error ? <ErrorBanner message={error} /> : null}

      {summary ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <Stat title="All requests" value={summary.total} />
            <Stat title="Last 7 days" value={summary.last_7_days} />
            {["asr", "tts", "llm", "telephony"].map((k) => (
              <Stat key={k} title={KIND_LABEL[k]} value={summary.by_kind[k] ?? 0} />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-3 rounded-v-md border border-v-line bg-white p-4">
              <SectionTitle title="Requests per day" note="Last 30 days, India time" />
              <div className="flex h-[140px] items-end gap-1" role="img" aria-label="Requests per day over the last 30 days">
                {summary.by_day.map((d) => (
                  <span key={d.date} title={`${d.date}: ${d.count}`} className="flex h-full flex-1 items-end">
                    <span
                      className={`w-full rounded-t-[3px] ${d.count ? "bg-v-accent" : "bg-v-track"}`}
                      style={{ height: `${Math.max(d.count ? 6 : 3, (d.count / maxDay) * 100)}%` }}
                    />
                  </span>
                ))}
              </div>
              <div className="flex justify-between text-[11px] text-v-muted">
                <span>{summary.by_day[0]?.date ?? ""}</span>
                <span>{summary.by_day.at(-1)?.date ?? ""}</span>
              </div>
            </div>
            <div className="flex flex-col gap-3 rounded-v-md border border-v-line bg-white p-4">
              <SectionTitle title="Most requested providers" />
              {summary.by_provider.length ? (
                summary.by_provider.slice(0, 8).map((p) => (
                  <div key={`${p.provider_id}-${p.kind}`} className="flex flex-col gap-1">
                    <span className="flex justify-between text-[13px]">
                      <span className="font-medium">
                        {p.provider_name} <span className="text-[11px] font-normal text-v-dim">{KIND_LABEL[p.kind] ?? p.kind}</span>
                      </span>
                      <span className="tabular-nums text-v-muted">{p.count}</span>
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-v-track">
                      <span className="block h-full rounded-full bg-v-accent" style={{ width: `${(p.count / maxProvider) * 100}%` }} />
                    </span>
                  </div>
                ))
              ) : (
                <span className="text-[13px] text-v-muted">No requests yet.</span>
              )}
            </div>
          </div>
        </>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <div className="w-56">
          <Select id="callbacks-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All kinds</option>
            {Object.entries(KIND_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-48">
          <Select id="callbacks-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <Loading label="Loading demo requests" />
      ) : rows.length === 0 ? (
        <EmptyState icon={<PhoneCall className="size-8" strokeWidth={1.5} />} title="No demo requests" body="They appear here when a sandbox organisation asks for a demo of a provider." />
      ) : (
        <TableShell minWidth={960}>
          <thead>
            <tr>
              <Th>Time</Th>
              <Th>Organisation</Th>
              <Th>Requested by</Th>
              <Th>Provider</Th>
              <Th>Note</Th>
              <Th>Phone</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="whitespace-nowrap text-v-muted">{formatWhen(r.created_at)}</Td>
                <Td className="font-medium">{r.org_name || r.org_id || "—"}</Td>
                <Td className="text-xs">{r.requested_by || "—"}</Td>
                <Td>
                  <span className="flex flex-col">
                    <span className="font-medium">{r.provider_name}</span>
                    <span className="text-[11px] text-v-dim">{KIND_LABEL[r.kind] ?? r.kind}</span>
                  </span>
                </Td>
                <Td className="max-w-[260px] text-xs text-v-muted">{r.note || "—"}</Td>
                <Td className="whitespace-nowrap font-mono text-[12px]">{r.contact_phone_masked || "—"}</Td>
                <Td>
                  <div className="w-36">
                    <Select id={`callback-status-${r.id}`} value={r.status} onChange={(e) => void changeStatus(r.id, e.target.value as CallbackStatus)}>
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {label(s)}
                        </option>
                      ))}
                    </Select>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}
    </main>
  );
}
