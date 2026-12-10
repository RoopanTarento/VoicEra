"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BellRing,
  BriefcaseBusiness,
  ChevronDown,
  ClipboardList,
  Compass,
  Droplet,
  GraduationCap,
  HeartPulse,
  LifeBuoy,
  Megaphone,
  MessageCircleQuestion,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { VoicePipeline } from "@/components/try/VoicePipeline";
import { SiteFooter } from "@/components/try/SiteFooter";
import { CyclingPhrase, useReducedMotion } from "@/components/try/CyclingPhrase";
import { PromptComposer, type ComposerMode } from "@/components/try/PromptComposer";
import { canCall, type DemoTemplate, type TryLanguage } from "@/lib/api/try-agent";
import { CARD_PROMPT, JOB_PHRASE, LANDING_PROMPTS, WHEN_OPTIONS, fillPrompt, promptById, type SlotKind } from "@/lib/landing-prompts";

/** An icon per template job, so the cards scan at a glance (one accent colour). */
const JOB_ICON: Record<string, typeof Compass> = {
  ANSWER: MessageCircleQuestion,
  INFORM: Megaphone,
  GUIDE: Compass,
  REMIND: BellRing,
  COLLECT: ClipboardList,
  RESOLVE: LifeBuoy,
};

/** An icon per ready-made prompt (the capsules under the box). */
const CHIP_ICON: Record<string, typeof Compass> = {
  health: HeartPulse,
  class10: GraduationCap,
  power: Zap,
  polio: Droplet,
  bribe: ShieldCheck,
  jobs: BriefcaseBusiness,
};

const FIRST_PROMPT = "health";

/** What the visitor fixed by tapping, sent with the text so the router
 * never has to guess them. */
export interface BuildPins {
  /** Language code picked on the highlighted word or the language ribbon. */
  language: string | null;
  /** Template of the ready-made prompt in the box, when one exists on the server. */
  templateId: string | null;
}

/** The builder's first screen: one prompt box. A ready-made prompt fills it,
 * with the language (and timing) as highlighted words to change in place; the
 * visitor can also edit the text or type their own. The arrow sends it to the
 * router, which picks the template and asks only what's missing. The six
 * capsules and the template cards (under "Customise your templates") fill the
 * box; they don't skip ahead.
 *
 * ``workspace`` is the Package Builder inside the sandbox: the same box,
 * capsules and cards, without the hero, the pipeline and the footer. */
export function Landing({
  templates,
  languages,
  defaultLanguage,
  description,
  onDescription,
  onBuild,
  routing,
  notice,
  workspace = false,
}: {
  templates: DemoTemplate[];
  languages: TryLanguage[];
  /** The catalogue's demo language code (the first prompt speaks it). */
  defaultLanguage: string | null;
  description: string;
  onDescription: (text: string) => void;
  onBuild: (pins: BuildPins) => void;
  routing: boolean;
  notice: string;
  workspace?: boolean;
}) {
  // The languages a test call works in on this server; if none says so (a
  // server without voice providers), all of them, so the page never looks empty.
  const ready = languages.filter((l) => canCall(l));
  const callable = ready.length ? ready : languages;
  const firstLanguage = callable.find((l) => l.code === defaultLanguage)?.code ?? callable[0]?.code ?? null;

  // Coming back to this screen with text already typed (e.g. the router
  // couldn't use it) keeps that text; otherwise the first prompt is shown.
  const [mode, setMode] = useState<ComposerMode>(description.trim() ? "text" : "sentence");
  const [active, setActive] = useState<string | null>(description.trim() ? null : FIRST_PROMPT);
  const [language, setLanguage] = useState<string | null>(firstLanguage);
  const [when, setWhen] = useState<string>(WHEN_OPTIONS[0]);
  const [openSlot, setOpenSlot] = useState<SlotKind | null>(null);
  // Picked on the ribbon while typing freely; cleared when the visitor edits a prompt's text.
  const [textLanguage, setTextLanguage] = useState<string | null>(null);
  // The headline keeps cycling until the visitor picks something.
  const [touched, setTouched] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(workspace);
  const boxRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  const prompt = active ? promptById(active) : undefined;
  const languageName = (code: string | null) => callable.find((l) => l.code === code)?.name ?? "English";
  const templateFor = (job: string) => templates.find((t) => t.job === job)?.template_id ?? null;

  const fill = (promptId: string, lang: string | null, timing: string) => {
    const p = promptById(promptId);
    if (p) onDescription(fillPrompt(p.text, { lang: languageName(lang), when: timing }));
  };

  // The first prompt goes in the box once, on arrival.
  useEffect(() => {
    if (mode === "sentence" && active && !description.trim()) fill(active, language, when);
    // Only on arrival: later changes go through the handlers below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A template card is further down the page: bring the box it just filled into view.
  const pickFromCard = (promptId: string) => {
    pick(promptId);
    boxRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "center",
    });
  };

  const pick = (promptId: string) => {
    setActive(promptId);
    setMode("sentence");
    setOpenSlot(null);
    setTouched(true);
    setTextLanguage(null);
    fill(promptId, language, when);
  };

  const chooseLanguage = (code: string) => {
    setTouched(true);
    if (mode === "sentence" && active) {
      setLanguage(code);
      fill(active, code, when);
    } else {
      setTextLanguage((current) => (current === code ? null : code));
    }
  };

  const chooseWhen = (timing: string) => {
    setWhen(timing);
    if (active) fill(active, language, timing);
  };

  // Editing the words: the text (and the language it names) is the visitor's now.
  const edit = () => {
    setMode("text");
    setOpenSlot(null);
    setTextLanguage(null);
  };

  const sentenceMode = mode === "sentence" && Boolean(prompt);
  const pinnedPhrase = touched && sentenceMode && prompt ? JOB_PHRASE[prompt.job] : null;
  const canSend = description.trim().length > 0 && !routing;
  const submit = () => onBuild(sentenceMode && prompt ? { language, templateId: templateFor(prompt.job) } : { language: textLanguage, templateId: null });

  const composer = (
    <div ref={boxRef}>
      <PromptComposer
        mode={sentenceMode ? "sentence" : "text"}
        promptText={sentenceMode && prompt ? prompt.text : null}
        values={{ lang: languageName(language), when }}
        description={description}
        onDescription={onDescription}
        languages={callable}
        selectedLanguage={sentenceMode ? language : textLanguage}
        onLanguage={chooseLanguage}
        onWhen={chooseWhen}
        openSlot={openSlot}
        onOpenSlot={setOpenSlot}
        onEdit={edit}
        onSubmit={submit}
        canSend={canSend}
        routing={routing}
        beam={!workspace}
      />
    </div>
  );

  const chips = (
    <div role="group" aria-label="Ready-made prompts" className={`flex flex-wrap gap-2.5 ${workspace ? "" : "justify-center"}`}>
      {LANDING_PROMPTS.filter((p) => p.chip).map((p) => {
        const Icon = CHIP_ICON[p.id] ?? MessageCircleQuestion;
        const on = sentenceMode && active === p.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            onClick={() => pick(p.id)}
            className={`inline-flex items-center gap-2 rounded-full border py-2.5 pl-3.5 pr-4 text-[14.5px] transition-[background-color,border-color,color] ${
              on ? "border-v-fg bg-v-fg font-semibold text-white" : "border-v-line bg-white text-v-fg hover:border-v-line-strong"
            }`}
          >
            <Icon className={`size-[17px] shrink-0 ${on ? "text-white" : "text-v-accent"}`} strokeWidth={1.9} aria-hidden="true" />
            {p.chip}
          </button>
        );
      })}
    </div>
  );

  const noun = workspace ? "package" : "template";
  const templateGrid = (
    <div className="v-tray-in grid grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-3">
      {templates.map((t) => {
        const Icon = JOB_ICON[t.job] ?? MessageCircleQuestion;
        const promptId = CARD_PROMPT[t.job];
        const on = sentenceMode && Boolean(prompt) && prompt?.job === t.job;
        const examples = t.example_uses
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3)
          .join(", ");
        return (
          <button
            key={t.template_id}
            type="button"
            aria-pressed={on}
            disabled={!promptId}
            onClick={() => promptId && pickFromCard(promptId)}
            className={`group flex flex-col items-start gap-3 rounded-[16px] border bg-white p-5 text-left transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 ${
              on
                ? "border-v-accent shadow-[0_0_0_1px_var(--v-accent),0_12px_30px_-18px_rgba(31,78,232,.45)]"
                : "border-v-line hover:border-v-line-strong hover:shadow-[0_10px_28px_-16px_rgba(20,22,26,.3)]"
            }`}
          >
            <span className="flex w-full items-center justify-between">
              <span
                className={`flex size-9 items-center justify-center rounded-[10px] transition-colors ${
                  on ? "bg-v-accent text-white" : "bg-v-pale text-v-accent group-hover:bg-v-accent group-hover:text-white"
                }`}
              >
                <Icon className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-muted">{t.job}</span>
            </span>
            <span className="text-[17px] font-semibold leading-snug tracking-tight">{t.name}</span>
            <span className="text-[13.5px] leading-relaxed text-v-muted-2">{t.description}</span>
            {examples ? <span className="flex-1 text-[13px] leading-relaxed text-v-accent">For example: {examples}</span> : null}
            <span className="mt-auto flex w-full items-center justify-between gap-3 border-t border-v-line pt-3 text-[13px] font-semibold text-v-fg">
              {on ? `In the box above` : `Use this ${noun}`}
              <ArrowRight
                className="size-4 shrink-0 text-v-muted transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-v-accent"
                strokeWidth={2}
              />
            </span>
          </button>
        );
      })}
    </div>
  );

  const cardsToggle = (
    <button
      type="button"
      aria-expanded={cardsOpen}
      onClick={() => setCardsOpen((v) => !v)}
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-semibold text-v-accent hover:bg-v-pale"
    >
      {cardsOpen ? `Hide ${noun} details` : `Customise your ${noun}s`}
      <ChevronDown className={`size-4 transition-transform ${cardsOpen ? "rotate-180" : ""}`} strokeWidth={2.25} aria-hidden="true" />
    </button>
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
          <p className="m-0 text-[14px] text-v-muted-2">Pick an example and change the highlighted words, or write your own.</p>
        </div>
        {composer}
        {noticeBox}
        {chips}
        <div className="mt-2 flex items-center gap-4">
          {cardsToggle}
          <span className="h-px flex-1 bg-v-line" />
        </div>
        {cardsOpen ? templateGrid : null}
      </section>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <section className="relative overflow-hidden border-b border-v-line bg-white">
        {/* A faint dot grid behind the hero, fading out at the edges. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(var(--v-line-strong)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]"
        />
        <div className="relative mx-auto flex w-full max-w-[880px] flex-col gap-8 px-4 pb-14 pt-14 sm:px-6 sm:pt-20">
          <div className="v-rise-in flex flex-col items-center gap-5 text-center">
            <span className="inline-flex items-center gap-2.5 rounded-full border border-v-line bg-white py-1.5 pl-3 pr-3.5 text-[12.5px] font-semibold text-v-fg">
              <span aria-hidden="true" className="v-wave flex h-3 items-center gap-[2px] text-v-accent">
                <i className="h-full" />
                <i className="h-full" />
                <i className="h-full" />
                <i className="h-full" />
              </span>
              Live demo · {callable.length} languages · No sign-up
            </span>
            <h1 className="m-0 flex flex-col items-center gap-2 text-[34px] font-bold leading-[1.08] tracking-[-1px] sm:text-[56px] sm:tracking-[-1.8px]">
              <span>Build a voice agent that</span>
              <CyclingPhrase pinned={pinnedPhrase} />
              <span>in under a minute</span>
            </h1>
            <p className="m-0 max-w-[52ch] text-[16px] leading-relaxed text-v-muted-2 sm:text-[18px]">
              Say what it should do, pick a language and start talking to it right in your browser. No sign-up.
            </p>
          </div>
          <div className="v-rise-in flex flex-col gap-5" style={{ animationDelay: "0.06s" }}>
            {composer}
            {noticeBox}
            {chips}
            <div className="flex justify-center">{cardsToggle}</div>
            {cardsOpen ? templateGrid : null}
          </div>
        </div>
      </section>

      <VoicePipeline />
      <SiteFooter />
    </div>
  );
}
