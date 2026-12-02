import type { TryAllowance } from "@/lib/api/try-agent";

/** A thin horizontal meter: blue, amber from 80 %, red when full. ``remaining``
 * draws what's left instead of what's used. */
export function UsageMeter({
  used,
  limit,
  remaining = false,
  className = "",
}: {
  used: number;
  limit: number;
  remaining?: boolean;
  className?: string;
}) {
  const share = limit > 0 ? Math.min(1, Math.max(0, used / limit)) : 0;
  const drawn = remaining ? 1 - share : share;
  const tone = share >= 1 ? "bg-[#c2410c]" : share >= 0.8 ? "bg-[#b45309]" : "bg-v-accent";
  return (
    <span
      className={`block h-1.5 w-full overflow-hidden rounded-full bg-[#e9ebf2] ${className}`.trim()}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuenow={used}
    >
      <span className={`v-bar-fill block h-full rounded-full ${remaining ? "bg-v-accent" : tone}`} style={{ width: `${drawn * 100}%` }} />
    </span>
  );
}

export function untilLabel(iso: string | null | undefined): string {
  if (!iso) return "soon";
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "soon";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h ? `${h} h ${m} min` : `${m} min`;
}

function Row({
  label,
  value,
  note,
  used,
  limit,
  muted,
}: {
  label: string;
  value: string;
  note: string;
  used: number;
  limit: number;
  muted: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 px-5 py-4">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[13.5px] font-semibold text-v-fg">{label}</span>
        <span className={`text-[13.5px] font-semibold tabular-nums ${muted ? "text-v-muted" : "text-v-fg"}`}>{value}</span>
      </div>
      <UsageMeter used={used} limit={limit} remaining />
      <span className="text-[12.5px] text-v-muted">{note}</span>
    </div>
  );
}

/** Signed out: the visitor's free trial, as a small two-row statement.
 * ``stacked`` drops the frame and puts the rows one above the other (inside
 * the top bar's TrialChip dropdown). */
export function TrialUsage({ allowance, stacked = false }: { allowance: TryAllowance; stacked?: boolean }) {
  const { browser, phone } = allowance;
  return (
    <section
      aria-label="Your free trial"
      className={`w-full overflow-hidden bg-white text-left ${stacked ? "" : "rounded-[14px] border border-v-line"}`}
    >
      <div className="border-b border-v-line px-5 py-2.5">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted">Your free trial</span>
      </div>
      <div className={`grid grid-cols-1 divide-y divide-v-line ${stacked ? "" : "sm:grid-cols-2 sm:divide-x sm:divide-y-0"}`}>
        <Row
          label="Browser test calls"
          value={browser.left > 0 ? `${browser.left} of ${browser.limit} left` : "None left"}
          note={browser.left > 0 ? "Each one builds a new agent. Renews a day after the last." : `New tests in ${untilLabel(browser.resets_at)}`}
          used={browser.used}
          limit={browser.limit}
          muted={browser.left <= 0}
        />
        <Row
          label="Phone test call"
          value={phone.left > 0 ? `${phone.left} of ${phone.limit} left` : "Used"}
          note={phone.left > 0 ? "Your agent calls your Indian mobile. One per person." : "Sign up to keep testing on your phone."}
          used={phone.used}
          limit={phone.limit}
          muted={phone.left <= 0}
        />
      </div>
    </section>
  );
}
