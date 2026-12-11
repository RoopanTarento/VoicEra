"use client";

import { useState } from "react";
import { Mic, Monitor, Smartphone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import type { DemoRole } from "@/lib/api/try-agent";

const GREETING_MAX = 400;

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-v-sm bg-v-pale px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[.12em] text-v-fg">
      {children}
    </span>
  );
}

/** Who the tester plays on the call (the knowledge base's role card). */
export function RoleCard({ role, compact = false }: { role: DemoRole; compact?: boolean }) {
  return (
    <div className="flex w-full items-start gap-3 rounded-v-xl bg-v-pale px-5 py-4 text-left">
      <UserRound className="mt-0.5 size-[18px] shrink-0 text-v-fg" strokeWidth={1.9} />
      <span className="flex flex-col gap-1">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted-2">You&apos;re playing</span>
        <span className="text-[15.5px] font-semibold leading-snug">{role.you_are}</span>
        {compact ? null : (
          <span className="text-[14px] text-v-muted-2">
            Try asking: “{role.try_asking}” Or just talk freely.
          </span>
        )}
      </span>
    </div>
  );
}

/** The agent before its test call: what it is, the line it opens with, and who the tester plays. */
export function Ready({
  templateName,
  languageName,
  sectorName,
  cards,
  language,
  opening,
  english,
  greeting,
  notice,
  role,
  onGreeting,
  onChangeSources,
  onStart,
  starting,
  error,
  callArea,
  startNote = "Uses your microphone. Nothing is saved until you sign in.",
  extra,
  delivery = "browser",
  onDelivery,
  phoneOff = false,
  browserOff = false,
}: {
  templateName: string;
  languageName: string;
  sectorName: string;
  cards: number;
  language: string;
  opening: string;
  english: string | null;
  greeting: string;
  notice: string;
  role: DemoRole;
  onGreeting: (text: string) => void;
  onChangeSources: () => void;
  onStart: () => void;
  starting: boolean;
  error: string;
  /** Replaces the browser call button (the phone call form, say). */
  callArea?: React.ReactNode;
  startNote?: string;
  /** Below the call: e.g. "Save to Agents" in the sandbox's Package Builder. */
  extra?: React.ReactNode;
  /** How the test call is taken: browser or phone, chosen right above the call button. */
  delivery?: "browser" | "phone";
  onDelivery?: (d: "browser" | "phone") => void;
  /** Phone calls aren't set up here: the phone option shows, greyed out. */
  phoneOff?: boolean;
  /** Today's browser tests are used (this agent was built for a phone call). */
  browserOff?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(greeting);

  return (
    <section className="mx-auto flex w-full max-w-[680px] flex-col items-center px-4 pb-16 pt-14 sm:px-6 animate-v-rise">
      <h1 className="m-0 text-center text-[30px] font-semibold tracking-tight sm:text-[36px]">Your agent is ready</h1>

      <div className="mt-8 flex w-full flex-col gap-3 rounded-[20px] border border-v-line bg-white px-6 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2">
          <Tag>{templateName}</Tag>
          <Tag>{languageName}</Tag>
          <Tag>
            {sectorName} · {cards} {cards === 1 ? "card" : "cards"}
          </Tag>
        </div>
        <span className="mt-2 font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted-2">It will open with</span>

        {editing ? (
          <div className="flex flex-col gap-3">
            <Textarea lang={language} rows={3} maxLength={GREETING_MAX} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Greeting" />
            <p className="m-0 text-[13px] text-v-muted-2">
              Always added: “<span lang={language}>{notice}</span>”
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                disabled={!draft.trim()}
                onClick={() => {
                  onGreeting(draft.trim());
                  setEditing(false);
                }}
              >
                Save greeting
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <button type="button" onClick={onChangeSources} className="ml-auto text-[13.5px] font-semibold text-v-accent underline underline-offset-4">
                Change sources
              </button>
            </div>
          </div>
        ) : (
          <>
            <p lang={language} className="m-0 text-[20px] font-medium leading-relaxed text-v-fg sm:text-[22px]">
              “{opening}”
            </p>
            {english ? <p className="m-0 text-[14.5px] text-v-muted-2">{english}</p> : null}
            <button
              type="button"
              onClick={() => {
                setDraft(greeting);
                setEditing(true);
              }}
              className="mt-2 self-start text-[14px] font-semibold text-v-accent underline underline-offset-4 hover:text-v-accent-deep"
            >
              Change greeting or sources
            </button>
          </>
        )}
      </div>

      <div className="mt-4 w-full">
        <RoleCard role={role} />
      </div>

      {error ? (
        <p role="alert" className="m-0 mt-4 w-full rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-[13.5px] text-v-danger">
          {error}
        </p>
      ) : null}

      {onDelivery ? <DeliverySwitch value={delivery} onChange={onDelivery} disabled={starting || editing} phoneOff={phoneOff} browserOff={browserOff} /> : null}

      {callArea ?? (
        <>
          <button
            type="button"
            onClick={onStart}
            disabled={starting || editing}
            className="mt-8 inline-flex items-center gap-3 rounded-full bg-v-accent px-9 py-4 text-[17px] font-semibold text-white shadow-[var(--v-shadow-primary)] transition-colors hover:bg-v-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Mic className="size-5" strokeWidth={2} />
            {starting ? "Connecting…" : "Start test call"}
          </button>
          <p className="m-0 mt-4 text-center text-[13.5px] text-v-muted-2">{startNote}</p>
        </>
      )}
      {extra}
    </section>
  );
}

/** Browser or phone for the test call, right above the call button. */
function DeliverySwitch({
  value,
  onChange,
  disabled,
  phoneOff,
  browserOff,
}: {
  value: "browser" | "phone";
  onChange: (d: "browser" | "phone") => void;
  disabled: boolean;
  phoneOff: boolean;
  browserOff: boolean;
}) {
  const off = (id: "browser" | "phone") => (id === "phone" ? phoneOff : browserOff);
  const options = [
    { id: "browser" as const, label: "In my browser", icon: <Monitor className="size-4" strokeWidth={1.9} /> },
    { id: "phone" as const, label: "On my phone", icon: <Smartphone className="size-4" strokeWidth={1.9} /> },
  ];
  return (
    <div className="mt-8 flex flex-col items-center gap-2">
      <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted-2">Take the test call</span>
      <div role="radiogroup" aria-label="Take the test call" className="inline-flex rounded-full border border-v-line bg-white p-1">
        {options.map((o) => {
          const on = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled || off(o.id)}
              title={off(o.id) ? (o.id === "phone" ? "Phone test calls aren't set up here yet" : "Today's browser tests are used") : undefined}
              onClick={() => onChange(o.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                on ? "bg-v-fg text-white" : "text-v-muted-2 hover:text-v-fg"
              }`}
            >
              {o.icon}
              {o.label}
            </button>
          );
        })}
      </div>
      {phoneOff ? <span className="text-[12.5px] text-v-muted-2">Phone test calls aren&apos;t set up here yet.</span> : null}
      {browserOff ? (
        <span className="text-[12.5px] text-v-muted-2">Today&apos;s browser tests are used, so this one calls your phone.</span>
      ) : null}
    </div>
  );
}
