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
