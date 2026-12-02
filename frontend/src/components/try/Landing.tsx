"use client";

import { useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowUp,
  BellRing,
  ClipboardList,
  Compass,
  LifeBuoy,
  Megaphone,
  MessageCircleQuestion,
} from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import { VoicePipeline } from "@/components/try/VoicePipeline";
import { SiteFooter } from "@/components/try/SiteFooter";
import { TrialUsage } from "@/components/try/TrialUsage";
import type { DemoTemplate, TryAllowance } from "@/lib/api/try-agent";

/** An icon per template job, so the cards scan at a glance (one accent colour). */
const JOB_ICON: Record<string, typeof Compass> = {
  ANSWER: MessageCircleQuestion,
  INFORM: Megaphone,
  GUIDE: Compass,
  REMIND: BellRing,
  COLLECT: ClipboardList,
  RESOLVE: LifeBuoy,
};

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

  // The box grows with what's typed, up to about seven lines.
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

  // ChatGPT-style: one slim line that grows as you type, the send button
  // inside it. On the public page a blue beam runs round its border.
  const composer = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={`flex items-end gap-2 rounded-[28px] py-2 pl-5 pr-2 transition-shadow focus-within:shadow-[0_0_0_4px_rgba(31,78,232,.10),0_14px_36px_-18px_rgba(31,78,232,.35)] ${
        workspace ? "border border-v-line-strong bg-white focus-within:border-v-accent" : "v-beam shadow-[0_14px_36px_-20px_rgba(20,22,26,.28)]"
      }`}
    >
      <label htmlFor="describe" className="sr-only">
        Describe what the agent should do
      </label>
      <textarea
        id="describe"
        ref={box}
        rows={1}
        maxLength={600}
        value={description}
        onChange={(e) => onDescription(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Describe what the agent should do"
        className="max-h-[188px] min-h-[40px] flex-1 resize-none self-center bg-transparent py-2 text-[16px] leading-6 text-v-fg outline-none placeholder:text-v-faint"
      />
      <button
        type="submit"
        disabled={!canSend}
        aria-label="Build agent"
        title="Build agent (Enter)"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-v-accent text-white transition-[background-color,transform] hover:bg-v-accent-deep active:scale-95 disabled:bg-[#c8d2f5]"
      >
        {routing ? <Spinner /> : <ArrowUp className="size-[18px]" strokeWidth={2.4} />}
      </button>
    </form>
  );

  const templateGrid = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {templates.map((t) => {
        const Icon = JOB_ICON[t.job] ?? MessageCircleQuestion;
        return (
          <button
            key={t.template_id}
            type="button"
            onClick={() => onTemplate(t.template_id)}
            className="group flex flex-col items-start gap-3 rounded-[14px] border border-v-line bg-white p-5 text-left transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-v-line-strong hover:shadow-[0_10px_28px_-16px_rgba(20,22,26,.3)]"
          >
            <span className="flex w-full items-center justify-between">
              <span className="flex size-9 items-center justify-center rounded-[10px] bg-v-pale text-v-accent transition-colors group-hover:bg-v-accent group-hover:text-white">
                <Icon className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-muted">{t.job}</span>
            </span>
            <span className="text-[17px] font-semibold leading-snug tracking-tight">{t.name}</span>
            <span className="text-[13.5px] leading-relaxed text-v-muted-2">{t.description}</span>
            <span className="mt-auto flex w-full items-center justify-between gap-3 border-t border-v-line pt-3 text-[12.5px] text-v-muted">
              <span className="line-clamp-1">
                {t.example_uses
                  .split(";")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 3)
                  .join(" · ")}
              </span>
              <ArrowRight className="size-4 shrink-0 text-v-muted transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-v-accent" strokeWidth={2} />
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
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-[22px] font-semibold tracking-[-.3px]">What should your agent do?</h2>
          <p className="m-0 text-[14px] text-v-muted-2">Describe it in a sentence, or pick a package below.</p>
        </div>
        {composer}
        {noticeBox}
        <div className="mt-6 flex items-center gap-4">
          <span className="shrink-0 text-[13px] font-semibold text-v-muted-2">Or pick a package</span>
          <span className="h-px flex-1 bg-v-line" />
        </div>
        {templateGrid}
      </section>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <section className="border-b border-v-line bg-white">
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-7 px-4 pb-12 pt-16 sm:px-6 sm:pt-24">
          <div className="v-rise-in flex flex-col items-center gap-3 text-center">
            <h1 className="m-0 text-[36px] font-bold leading-[1.08] tracking-[-1px] text-balance sm:text-[52px] sm:tracking-[-1.6px]">
              Welcome to VoicEra <span className="text-v-accent">Sandbox</span>
            </h1>
            <p className="m-0 max-w-[48ch] text-[16px] leading-relaxed text-v-muted-2 sm:text-[18px]">
              Talk to your own voice agent in under a minute. Describe what it should do.
            </p>
          </div>
          <div className="v-rise-in" style={{ animationDelay: "0.06s" }}>
            {composer}
          </div>
          {noticeBox}
          {allowance ? (
            <div className="v-rise-in" style={{ animationDelay: "0.12s" }}>
              <TrialUsage allowance={allowance} />
            </div>
          ) : null}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-16 pt-14 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-semibold text-v-accent">Or start from a template</span>
            <h2 className="m-0 text-[24px] font-semibold tracking-[-.4px]">Six jobs a public-service agent does</h2>
          </div>
          <p className="m-0 max-w-[40ch] text-[14px] text-v-muted-2">Pick one, answer four short questions, and take the test call.</p>
        </div>
        {templateGrid}
      </section>

      <VoicePipeline />
      <SiteFooter />
    </div>
  );
}
