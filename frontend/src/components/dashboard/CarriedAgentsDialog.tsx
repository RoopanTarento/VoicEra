"use client";

import { AudioLines, Check, Phone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { HandoffRail } from "@/components/try/HandoffRail";
import type { CarriedAgent } from "@/lib/carry-agents";

/** Right after signing in: the agents built before signing up have just moved
 * into this workspace. The card lands in "Your workspace", the three steps
 * show as done, and the two next moves are one click away. Only what the save
 * really keeps is listed (knowledge, greeting, voice; the test call isn't
 * moved). */
export function CarriedAgentsDialog({
  agents,
  sharedPhone,
  onCallMe,
  onClose,
  onAgents,
}: {
  agents: CarriedAgent[];
  /** Calls go out on the sandbox's shared number, so the agent can ring a phone now. */
  sharedPhone: boolean;
  /** Opens Call me for the first agent; absent when this role can't place phone calls. */
  onCallMe?: (agentId: string) => void;
  /** Closing the dialog (and "Go to Agents" when ``onAgents`` isn't given). */
  onClose: () => void;
  /** "Go to Agents", when it leaves this page. */
  onAgents?: () => void;
}) {
  const first = agents[0];
  if (!first) return null;
  const many = agents.length > 1;
  return (
    <Dialog open onClose={onClose} widthClassName="max-w-[460px]">
      <div className="flex flex-col gap-5 p-6 sm:p-7">
        <div className="flex flex-col gap-1.5 text-center">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-v-accent">Moved in</span>
          <h2 className="m-0 text-[22px] font-semibold tracking-tight">
            {many ? `Your ${agents.length} agents are in your workspace` : "Your agent is in your workspace"}
          </h2>
        </div>

        <div className="relative rounded-[18px] border-2 border-dashed border-v-blue-soft bg-v-pale/40 px-3.5 pb-3.5 pt-5">
          <span className="absolute -top-2.5 left-4 bg-white px-1.5 font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-accent">
            Your workspace · Agents
          </span>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {agents.slice(0, 3).map((a, i) => (
              <li
                key={a.agent_id}
                className="v-land-in flex items-center gap-3 rounded-[14px] border border-v-accent/40 bg-white px-3 py-2.5 shadow-[0_0_0_4px_rgba(31,78,232,.08)]"
                style={{ animationDelay: `${0.15 + i * 0.12}s` }}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-v-accent text-white">
                  <AudioLines className="size-4" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{a.name}</span>
                <span className="shrink-0 rounded-full bg-v-pale px-2 py-0.5 text-[11px] font-semibold text-v-accent">New</span>
              </li>
            ))}
          </ul>
          {agents.length > 3 ? <p className="m-0 mt-2 text-center text-[12.5px] text-v-muted-2">and {agents.length - 3} more</p> : null}
        </div>

        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13.5px]">
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-v-ok" strokeWidth={2.6} aria-hidden="true" />
            <span>Saved with {many ? "their" : "its"} knowledge, greeting and voice, ready to edit.</span>
          </li>
          {sharedPhone ? (
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-v-ok" strokeWidth={2.6} aria-hidden="true" />
              <span>A phone line is ready: calls come from the shared sandbox number.</span>
            </li>
          ) : null}
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-v-ok" strokeWidth={2.6} aria-hidden="true" />
            <span>Start a campaign, or connect a number of your own, whenever you&apos;re ready.</span>
          </li>
        </ul>

        <div className="rounded-[14px] bg-v-surface-sunk px-4 py-3">
          <HandoffRail current={3} compact />
        </div>

        <div className={`grid gap-2 ${onCallMe && sharedPhone ? "grid-cols-[1.2fr_1fr]" : "grid-cols-1"}`}>
          {onCallMe && sharedPhone ? (
            <Button onClick={() => onCallMe(first.agent_id)} className="h-11 justify-center">
              <Phone className="size-4" strokeWidth={2} aria-hidden="true" />
              Call me now
            </Button>
          ) : null}
          <Button variant={onCallMe && sharedPhone ? "outline" : "primary"} onClick={onAgents ?? onClose} className="h-11 justify-center">
            Go to Agents
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
