"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  BellRing,
  ClipboardList,
  Compass,
  LifeBuoy,
  Megaphone,
  MessageCircleQuestion,
  Monitor,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import { FixedStack } from "@/components/try/FixedStack";
import { SiteFooter } from "@/components/try/SiteFooter";
import type { DemoTemplate, TryAllowance } from "@/lib/api/try-agent";

/** What each template's job looks like, so the cards read at a glance. */
const JOBS: Record<string, { icon: typeof Compass; tint: string; ink: string }> = {
  ANSWER: { icon: MessageCircleQuestion, tint: "bg-[#eaf0ff]", ink: "text-[#1f4ee8]" },
  INFORM: { icon: Megaphone, tint: "bg-[#fff1e6]", ink: "text-[#c2410c]" },
  GUIDE: { icon: Compass, tint: "bg-[#e7f8f1]", ink: "text-[#047857]" },
  REMIND: { icon: BellRing, tint: "bg-[#f3edff]", ink: "text-[#6d28d9]" },
  COLLECT: { icon: ClipboardList, tint: "bg-[#fdecf4]", ink: "text-[#be185d]" },
  RESOLVE: { icon: LifeBuoy, tint: "bg-[#e8f6fb]", ink: "text-[#0e7490]" },
};

/** Prompts a visitor can start from (they fill the box; nothing is sent until Build). */
const SUGGESTIONS = [
  "Answer questions about new electricity connections in Kannada",
  "Remind mothers about their child's next vaccination, in Hindi",
  "Take water supply complaints and give a ticket number",
  "Tell farmers today's mandi prices in Marathi",
];

function untilLabel(iso: string | null): string {
  if (!iso) return "soon";
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "soon";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h ? `${h} h ${m} min` : `${m} min`;
}

/** Signed out: what the visitor can still try, under the composer. */
function AllowanceStrip({ allowance }: { allowance: TryAllowance }) {
  const { browser, phone } = allowance;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-[13px]">
      <span
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
          browser.left > 0 ? "border-v-line bg-white text-v-muted-2" : "border-[#f5d0a9] bg-[#fff7ed] text-[#9a3412]"
        }`}
      >
        <Monitor className="size-3.5" strokeWidth={2} aria-hidden="true" />
        {browser.left > 0 ? (
          <>
            <span className="font-semibold text-v-fg">
              {browser.left} of {browser.limit}
            </span>{" "}
            free browser tries left
          </>
        ) : (
          <>New browser tries in {untilLabel(browser.resets_at)}</>
        )}
      </span>
      <span
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
          phone.left > 0 ? "border-v-line bg-white text-v-muted-2" : "border-v-line bg-v-bg text-v-muted"
        }`}
      >
        <Smartphone className="size-3.5" strokeWidth={2} aria-hidden="true" />
        {phone.left > 0 ? (
          <>
            <span className="font-semibold text-v-fg">1</span> free phone call
          </>
        ) : (
          <>Free phone call used</>
        )}
      </span>
    </div>
  );
}

/** The builder's first screen: describe the agent in a sentence (the router
 * picks the template and asks only what's missing), or start from one of the
 * six templates. ``workspace`` is the Package Builder inside the sandbox (no
 * hero or footer; the templates are "packages"). */
export function Landing({
  templates,
  description,
  onDescription,
  onBuild,
  onTemplate,
  routing,
  notice,
  workspace = false,
  allowance = null,
}: {
  templates: DemoTemplate[];
  description: string;
  onDescription: (text: string) => void;
  onBuild: () => void;
  onTemplate: (templateId: string) => void;
  routing: boolean;
  notice: string;
  workspace?: boolean;
  allowance?: TryAllowance | null;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [hint, setHint] = useState(0);

  // The placeholder cycles through examples while the box is empty.
  useEffect(() => {
    if (description) return;
    const id = window.setInterval(() => setHint((i) => (i + 1) % SUGGESTIONS.length), 3600);
    return () => window.clearInterval(id);
  }, [description]);

  // The box grows with what's typed, up to about six lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 188)}px`;
  }, [description]);

  const canSend = description.trim().length > 0 && !routing;
  const submit = () => {
    if (canSend) onBuild();
  };

  const composer = (
    <form
      className="v-glow-ring rounded-[28px]"
      data-glow={routing ? "on" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="relative flex flex-col gap-2 rounded-[28px] border border-v-line bg-white px-5 pb-3 pt-4 shadow-[0_24px_60px_-28px_rgba(31,78,232,.35),0_2px_6px_rgba(20,22,26,.04)] sm:px-6">
        <label htmlFor="describe" className="sr-only">
          Describe your agent
        </label>
        <textarea
          id="describe"
          ref={box}
          rows={2}
          maxLength={600}
          value={description}
          onChange={(e) => onDescription(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={SUGGESTIONS[hint]}
          className="min-h-[64px] w-full resize-none bg-transparent text-[17px] leading-relaxed text-v-fg outline-none placeholder:text-v-faint sm:text-[18px]"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-[12.5px] text-v-muted">
            <Sparkles className="size-3.5 text-v-accent" strokeWidth={2} aria-hidden="true" />
            {workspace ? "We pick the package and ask only what's missing." : "We pick the template and ask only what's missing."}
          </span>
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Build agent"
            className="v-shine inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-v-accent text-white shadow-[0_10px_24px_-8px_rgba(31,78,232,.8)] transition-[transform,background-color,opacity] hover:bg-v-accent-deep active:scale-95 disabled:opacity-35 disabled:shadow-none"
          >
            {routing ? <Spinner /> : <ArrowUp className="size-5" strokeWidth={2.4} />}
          </button>
        </div>
      </div>
    </form>
  );

  const suggestions = (
    <div className="flex flex-wrap justify-center gap-2">
      {SUGGESTIONS.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => {
            onDescription(s);
            box.current?.focus();
          }}
          className="rounded-full border border-v-line bg-white/80 px-3.5 py-1.5 text-[13px] text-v-muted-2 backdrop-blur transition-colors hover:border-v-accent hover:text-v-fg"
        >
          {s}
        </button>
      ))}
    </div>
  );

  const templateGrid = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {templates.map((t, i) => {
        const job = JOBS[t.job] ?? JOBS.ANSWER;
        const Icon = job.icon;
        return (
          <button
            key={t.template_id}
            type="button"
            onClick={() => onTemplate(t.template_id)}
            style={{ animationDelay: `${0.05 * i}s` }}
            className="v-rise-in group flex flex-col items-start gap-3 rounded-[22px] border border-v-line bg-white p-5 text-left transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-v-accent/40 hover:shadow-[0_22px_44px_-24px_rgba(31,78,232,.45)]"
          >
            <span className="flex w-full items-center justify-between">
              <span className={`flex size-10 items-center justify-center rounded-[12px] ${job.tint} ${job.ink}`}>
                <Icon className="size-[19px]" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-muted">{t.job}</span>
            </span>
            <span className="text-[18px] font-semibold leading-snug tracking-tight">{t.name}</span>
            <span className="text-[13.5px] font-light leading-relaxed text-v-muted-2">{t.description}</span>
            <span className="mt-auto flex w-full items-center justify-between gap-3 border-t border-v-line pt-3 text-[12.5px] leading-relaxed text-v-muted">
              <span className="line-clamp-1">
                {t.example_uses
                  .split(";")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 3)
                  .join(" · ")}
              </span>
              <ArrowRight className="size-4 shrink-0 text-v-accent opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={2} />
            </span>
          </button>
        );
      })}
    </div>
  );

  const noticeBox = notice ? (
    <p role="alert" className="m-0 rounded-v-md border border-v-danger-line bg-v-danger-pale px-4 py-3 text-[13.5px] text-v-danger">
      {notice}
    </p>
  ) : null;

  if (workspace) {
    return (
      <section className="mx-auto flex w-full max-w-[960px] flex-col gap-5 pb-8 pt-2 animate-v-rise">
        <div className="flex flex-col gap-1.5">
          <h2 className="m-0 text-[26px] font-bold tracking-[-.5px]">What should your agent do?</h2>
          <p className="m-0 text-[14.5px] font-light text-v-muted-2">Describe it in a sentence, or pick a package below.</p>
        </div>
        {composer}
        {noticeBox}
        <div className="mt-6 flex items-center gap-4">
          <span className="shrink-0 font-mono text-[10.5px] font-semibold uppercase tracking-[.14em] text-v-muted-2">Or pick a package</span>
          <span className="h-px flex-1 bg-v-line" />
        </div>
        {templateGrid}
      </section>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <section className="relative isolate overflow-hidden">
        <span aria-hidden="true" className="v-aurora pointer-events-none absolute -inset-x-20 -top-40 bottom-0 -z-10" />
        <span aria-hidden="true" className="v-dotgrid pointer-events-none absolute inset-0 -z-10" />
        <div className="mx-auto flex w-full max-w-[880px] flex-col items-center gap-7 px-4 pb-14 pt-14 text-center sm:px-6 sm:pt-20">
          <span className="v-rise-in inline-flex items-center gap-2 rounded-full border border-v-line bg-white/80 px-3.5 py-1.5 text-[12.5px] font-medium text-v-muted-2 backdrop-blur">
            <span className="size-2 rounded-full bg-[#10b981] animate-v-live" aria-hidden="true" />
            Free sandbox · no sign-up to start
          </span>
          <div className="v-rise-in flex flex-col items-center gap-4" style={{ animationDelay: "0.06s" }}>
            <h1 className="m-0 text-[40px] font-extrabold leading-[1.02] tracking-[-1.6px] text-balance sm:text-[64px] sm:tracking-[-2.4px]">
              Welcome to VoicEra{" "}
              <span className="bg-[linear-gradient(100deg,#1f4ee8_10%,#4f8cff_55%,#14b8a6_100%)] bg-clip-text text-transparent">Sandbox</span>
            </h1>
            <p className="m-0 max-w-[48ch] text-[17px] font-light leading-relaxed text-v-muted-2 sm:text-[19px]">
              Talk to your own voice agent in under a minute. Say what it should do, in any of 22+ Indian languages.
            </p>
          </div>
          <div className="v-rise-in w-full text-left" style={{ animationDelay: "0.12s" }}>
            {composer}
          </div>
          {noticeBox ? <div className="w-full text-left">{noticeBox}</div> : null}
          <div className="v-rise-in w-full" style={{ animationDelay: "0.18s" }}>
            {suggestions}
          </div>
          {allowance ? (
            <div className="v-rise-in" style={{ animationDelay: "0.22s" }}>
              <AllowanceStrip allowance={allowance} />
            </div>
          ) : null}
          <div className="v-rise-in pt-2" style={{ animationDelay: "0.26s" }}>
            <FixedStack />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-20 pt-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] text-v-accent">Or start from a template</span>
            <h2 className="m-0 text-[26px] font-bold tracking-[-.6px] sm:text-[30px]">Six jobs a public-service agent does</h2>
          </div>
          <p className="m-0 max-w-[40ch] text-[14px] font-light text-v-muted-2">Pick one, answer four quick questions, and take the test call.</p>
        </div>
        {templateGrid}
      </section>

      <SiteFooter />
    </div>
  );
}
