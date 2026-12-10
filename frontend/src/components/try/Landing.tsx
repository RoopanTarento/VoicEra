"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { VoicePipeline } from "@/components/try/VoicePipeline";
import { SiteFooter } from "@/components/try/SiteFooter";
import { CyclingPhrase, useReducedMotion } from "@/components/try/CyclingPhrase";
import { HeroLine, TemplateScene } from "@/components/try/LandingVisuals";
import { PromptComposer, type ComposerMode } from "@/components/try/PromptComposer";
import { canCall, type DemoTemplate, type TryLanguage } from "@/lib/api/try-agent";
import { CARD_PROMPT, JOB_PHRASE, LANDING_PROMPTS, WHEN_OPTIONS, fillPrompt, promptById, type SlotKind } from "@/lib/landing-prompts";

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
  // Each change (a new phrase, a prompt, a language, the arrow) lifts the hero's line.
  const [pulse, setPulse] = useState(0);
  const lift = useCallback(() => setPulse((p) => p + 1), []);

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
    lift();
  };

  const chooseLanguage = (code: string) => {
    setTouched(true);
    lift();
    if (mode === "sentence" && active) {
      setLanguage(code);
      fill(active, code, when);
    } else {
      setTextLanguage((current) => (current === code ? null : code));
    }
  };

  const chooseWhen = (timing: string) => {
    setWhen(timing);
    lift();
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
  const submit = () => {
    lift();
    onBuild(sentenceMode && prompt ? { language, templateId: templateFor(prompt.job) } : { language: textLanguage, templateId: null });
  };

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
    <div role="group" aria-label="Ready-made prompts" className={`flex flex-wrap gap-2 ${workspace ? "" : "justify-center"}`}>
      {LANDING_PROMPTS.filter((p) => p.chip).map((p) => {
        const on = sentenceMode && active === p.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            onClick={() => pick(p.id)}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-[14px] transition-[background-color,border-color,color] ${
              on ? "border-v-fg bg-v-fg font-semibold text-white" : "border-v-line bg-white/85 text-v-fg backdrop-blur-sm hover:border-v-accent/40"
            }`}
          >
            <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${on ? "bg-white" : "bg-[#8fa8ff]"}`} />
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
            className={`group flex flex-col overflow-hidden rounded-[16px] border bg-white text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 ${
              on
                ? "border-v-accent shadow-[0_0_0_3px_rgba(31,78,232,.12),0_14px_32px_-20px_rgba(31,78,232,.5)]"
                : "border-v-line hover:border-[#8fa8ff] hover:shadow-[0_12px_28px_-18px_rgba(31,78,232,.35)]"
            }`}
          >
            <TemplateScene job={t.job} on={on} />
            <span className="flex flex-1 flex-col gap-1.5 px-5 pb-4 pt-4">
              <span className="text-[16.5px] font-semibold leading-snug tracking-tight">{t.name}</span>
              <span className="text-[13.5px] leading-relaxed text-v-muted-2">{t.description}</span>
              {examples ? <span className="flex-1 pt-1 text-[13px] leading-relaxed text-v-accent">For example: {examples}</span> : null}
              <span className="mt-3 flex w-full items-center justify-between gap-3 border-t border-v-line pt-3 text-[13px] font-semibold text-v-fg">
                {on ? `In the box above` : `Use this ${noun}`}
                <ArrowRight
                  className="size-4 shrink-0 text-v-muted transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-v-accent"
                  strokeWidth={2}
                />
              </span>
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
      <section className="relative overflow-hidden border-b border-v-line bg-v-bg">
        {/* A soft blue glow from the top that breathes, and a fainter one drifting across it. */}
        <div
          aria-hidden="true"
          className="v-glow pointer-events-none absolute left-1/2 top-[-300px] h-[620px] w-[760px] -translate-x-1/2 rounded-full sm:top-[-320px] sm:h-[760px] sm:w-[1180px]"
        />
        <div
          aria-hidden="true"
          className="v-glow-2 pointer-events-none absolute left-[56%] top-[-200px] h-[420px] w-[520px] rounded-full sm:h-[520px] sm:w-[720px]"
        />

        <div className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center gap-5 px-4 pt-16 text-center sm:px-6 sm:pt-24">
          <span className="v-rise-in inline-flex items-center gap-2 rounded-full border border-v-accent/20 bg-white/75 py-1.5 pl-3 pr-3.5 text-[12.5px] font-semibold text-v-accent-deep backdrop-blur-sm">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-v-accent" />
            Live demo · {callable.length} languages · No sign-up
          </span>
          <h1 className="v-rise-in m-0 text-[34px] font-bold leading-[1.1] tracking-[-1.1px] sm:text-[50px] sm:tracking-[-1.8px] lg:text-[60px] lg:tracking-[-2.2px]">
            <span className="block">Build a voice agent</span>
            <span className="block lg:whitespace-nowrap">
              that <CyclingPhrase pinned={pinnedPhrase} onTick={lift} />.
            </span>
          </h1>
          <p className="v-rise-in m-0 max-w-[54ch] text-[16px] leading-relaxed text-v-muted-2 sm:text-[18px]">
            Ready in under a minute. Say what it should do, pick a language and talk to it right in your browser.
          </p>
        </div>

        {/* The single line runs across the page, through the box. */}
        <div className="v-rise-in relative mt-10 py-6 sm:mt-12" style={{ animationDelay: "0.06s" }}>
          <HeroLine pulse={pulse} />
          <div className="relative mx-auto w-full max-w-[860px] px-4 sm:px-6">{composer}</div>
        </div>

        <div className="relative mx-auto flex w-full max-w-[1040px] flex-col gap-5 px-4 pb-16 pt-4 sm:px-6">
          {noticeBox}
          {chips}
          <div className="flex justify-center">{cardsToggle}</div>
          {cardsOpen ? templateGrid : null}
        </div>
      </section>

      <VoicePipeline />
      <SiteFooter />
    </div>
  );
}
