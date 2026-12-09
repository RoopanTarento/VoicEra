"use client";

import { Clock, PhoneCall } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { minutesLabel, timeUntil, wholeMinutes, type SharedPhone } from "@/lib/shared-phone";

/** Integrations, on the sandbox: phone calls come with the workspace on the
 * shared sandbox number, with today's limits. Values come from the API
 * (GET /sandbox/limits, GET /try/catalogue); nothing here is configurable. */
export function SandboxTelephony({ phone }: { phone: SharedPhone }) {
  if (!phone.enabled) return null;
  const minutesPerCall = phone.callMaxSeconds ? Math.round(phone.callMaxSeconds / 60) : null;
  const tiles = [
    phone.phoneMinutes ? { value: `${phone.phoneMinutes.limit} min`, label: "Phone time per day" } : null,
    minutesPerCall ? { value: `${minutesPerCall} min`, label: "Per call" } : null,
    phone.campaignMaxNumbers ? { value: String(phone.campaignMaxNumbers), label: "Numbers per campaign" } : null,
    phone.campaignsAtOnce ? { value: String(phone.campaignsAtOnce), label: phone.campaignsAtOnce === 1 ? "Campaign at a time" : "Campaigns at a time" } : null,
  ].filter((t): t is { value: string; label: string } => t !== null);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="sandbox-telephony-title">
      <div className="flex items-center gap-2">
        <h2 id="sandbox-telephony-title" className="font-mono text-[10px] uppercase tracking-[.16em] text-v-muted">
          Telephony
        </h2>
        <Badge tone="accent">Provided by sandbox</Badge>
      </div>

      <div className="overflow-hidden rounded-v-md border border-v-line bg-white">
        <div className="flex items-center gap-3 border-b border-v-line px-4 py-3.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-v-pale text-v-accent">
            <PhoneCall className="size-4" strokeWidth={1.9} />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="font-medium text-v-fg">Phone calls</span>
            <span className="text-xs text-v-muted">Outbound test calls and campaigns. No keys or setup needed.</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-v-line text-left font-mono text-[10px] uppercase tracking-[.1em] text-v-muted">
                <th className="px-4 py-2.5 font-medium">Number</th>
                <th className="px-4 py-2.5 font-medium">Used for</th>
                <th className="px-4 py-2.5 font-medium">Agents</th>
                <th className="px-4 py-2.5 font-medium">Incoming calls</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-[13px]">{phone.callerId ?? "Shared sandbox number"}</td>
                <td className="px-4 py-3">Test calls and campaigns</td>
                <td className="px-4 py-3">Every agent without telephony of your own</td>
                <td className="px-4 py-3 text-v-muted-2">Not accepted</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="border-t border-v-line px-4 py-3 text-xs leading-relaxed text-v-muted">
          Shared by every sandbox user. It can&apos;t be attached to or removed from an agent, and calls to it don&apos;t reach
          an agent. Connect a telephony provider below to use numbers of your own instead.
        </p>
      </div>

      {tiles.length > 0 ? (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="flex flex-col gap-1 rounded-v-md border border-v-line bg-white px-4 py-3.5">
              <dt className="order-2 text-xs text-v-muted">{t.label}</dt>
              <dd className="order-1 m-0 text-[22px] font-semibold tracking-tight text-v-fg">{t.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

/** Today's phone time (test calls and campaigns together), with the reset. */
export function PhoneTimeToday({ phone }: { phone: SharedPhone }) {
  const minutes = phone.phoneMinutes;
  if (!minutes) return null;
  const used = wholeMinutes(minutes.used);
  const pct = minutes.limit > 0 ? Math.min(100, (minutes.used / minutes.limit) * 100) : 0;
  const resetIn = timeUntil(minutes.resetsAt);
  return (
    <section className="flex flex-col gap-2 rounded-v-md bg-v-soft p-4" aria-label="Phone time today">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
          <Clock className="size-3.5 text-v-muted" strokeWidth={1.9} /> Phone time today
        </span>
        <span className="font-mono text-[13px]">
          {used} of {minutes.limit} min
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-v-track" aria-hidden="true">
        <div className={`h-full rounded-full ${pct >= 100 ? "bg-v-danger" : "bg-v-accent"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[12px] leading-relaxed text-v-muted">
        Includes test calls and campaigns. Resets at midnight India time{resetIn ? `, ${resetIn}` : ""}.
      </p>
    </section>
  );
}

/** How a campaign runs on the shared sandbox number, with this sandbox's real values. */
export function SandboxCampaignRules({ phone }: { phone: SharedPhone }) {
  const minutesPerCall = phone.callMaxSeconds ? Math.round(phone.callMaxSeconds / 60) : null;
  const daily = phone.phoneMinutes?.limit;
  const atOnce = phone.campaignsAtOnce;
  const rules = [
    `Calls come from ${phone.callerId ?? "the shared sandbox number"}.`,
    "A few numbers are dialled at once. When many campaigns run, they share the lines and each dials fewer at a time.",
    minutesPerCall ? `Each call ends after ${minutesPerCall} ${minutesPerCall === 1 ? "minute" : "minutes"}.` : null,
    daily
      ? `Calls use your ${minutesLabel(daily)} of daily phone time. The campaign pauses when it runs out and picks up again on its own after midnight India time.`
      : null,
    atOnce ? (atOnce === 1 ? "One campaign can run at a time." : `${atOnce} campaigns can run at a time.`) : null,
  ].filter((r): r is string => Boolean(r));
  return (
    <section className="flex flex-col gap-2.5 rounded-v-md border border-v-line bg-v-soft p-3.5" aria-label="How sandbox campaigns run">
      <span className="text-xs font-semibold uppercase tracking-[.08em] text-v-muted">How sandbox campaigns run</span>
      <ul className="m-0 flex list-disc flex-col gap-1.5 pl-4 text-[13px] leading-relaxed text-v-muted-2">
        {rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </section>
  );
}
