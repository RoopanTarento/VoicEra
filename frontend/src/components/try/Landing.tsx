"use client";

import { useCallback, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { VoicePipeline } from "@/components/try/VoicePipeline";
import { SiteFooter } from "@/components/try/SiteFooter";
import { CyclingPhrase } from "@/components/try/CyclingPhrase";
import { SignalArcs } from "@/components/try/LandingVisuals";
import { PromptComposer, type ComposerMode } from "@/components/try/PromptComposer";
import { canCall, type AddedSource, type DemoTemplate, type TryLanguage } from "@/lib/api/try-agent";
import { JOB_PHRASE, LANDING_PROMPTS, WHEN_OPTIONS, fillPrompt, promptById, type SlotKind } from "@/lib/landing-prompts";

/** A template card's job, in one word. */
const JOB_WORD: Record<string, string> = {
  ANSWER: "Answers",
  INFORM: "Informs",
  GUIDE: "Guides",
  REMIND: "Reminds",
  COLLECT: "Collects",
  RESOLVE: "Resolves",
  CONNECT: "Connects",
};

/** What the visitor fixed by tapping, sent with the text so the router
 * never has to guess them. */
export interface BuildPins {
  /** Language code picked on the highlighted word or in the language tray. */
  language: string | null;
  /** Template of the ready-made prompt in the box, when one exists on the server. */
  templateId: string | null;
  /** The capsule's department (used when the server has it). */
  sectorId?: string | null;
  /** A capsule's prompt: build the agent at once, with no questions. */
  direct?: boolean;
  /** What an announcement agent says (the power-cut capsule). */
  announcement?: string;
}

/** The builder's first screen: one prompt box, empty until the visitor types,
 * speaks or taps a capsule. A capsule fills it with a ready-made prompt whose
 * language (and timing) are highlighted words to change in place; the arrow
 * then builds that agent at once, with no questions. Typed or spoken text goes
 * to the router, which picks the template and asks only what's missing. A
 * template card (under "Customise your templates") skips the box: it opens
 * that template's four questions, from the department on.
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
  onTemplate,
  routing,
  notice,
  attachments,
  onAttachments,
  workspace = false,
}: {
  templates: DemoTemplate[];
  languages: TryLanguage[];
  /** The catalogue's demo language code (the first prompt speaks it). */
  defaultLanguage: string | null;
  description: string;
  onDescription: (text: string) => void;
  onBuild: (pins: BuildPins) => void;
  /** A template card: its questions, from Q1, with the language picked so far (if any). */
  onTemplate: (templateId: string, language: string | null) => void;
  routing: boolean;
  notice: string;
  attachments: AddedSource[];
  onAttachments: (next: AddedSource[]) => void;
  workspace?: boolean;
}) {
  // The languages a test call works in on this server; if none says so (a
  // server without voice providers), all of them, so the page never looks empty.
  const ready = languages.filter((l) => canCall(l));
  const callable = ready.length ? ready : languages;
  const firstLanguage = callable.find((l) => l.code === defaultLanguage)?.code ?? callable[0]?.code ?? null;

  // The box starts empty; coming back with text typed (e.g. the router
  // couldn't use it) keeps that text.
  const [mode, setMode] = useState<ComposerMode>("text");
  const [active, setActive] = useState<string | null>(null);
  const [language, setLanguage] = useState<string | null>(firstLanguage);
  const [when, setWhen] = useState<string>(WHEN_OPTIONS[0]);
  const [openSlot, setOpenSlot] = useState<SlotKind | null>(null);
  // Picked on the ribbon while typing freely; cleared when the visitor edits a prompt's text.
  const [textLanguage, setTextLanguage] = useState<string | null>(null);
  // The headline keeps cycling until the visitor picks something.
  const [touched, setTouched] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(workspace);
  // Each change (a new phrase, a prompt, a language, the arrow) sends one more signal arc.
  const [pulse, setPulse] = useState(0);
  const lift = useCallback(() => setPulse((p) => p + 1), []);

  const prompt = active ? promptById(active) : undefined;
  const languageName = (code: string | null) => callable.find((l) => l.code === code)?.name ?? "English";
  const templateFor = (job: string) => templates.find((t) => t.job === job)?.template_id ?? null;

  const fill = (promptId: string, lang: string | null, timing: string) => {
    const p = promptById(promptId);
    if (p) onDescription(fillPrompt(p.text, { lang: languageName(lang), when: timing }));
  };

  // A template card starts that template at once, in the language picked so
  // far (the language question still lets the visitor change it).
  const startFromCard = (templateId: string) => {
    if (routing) return;
    lift();
    onTemplate(templateId, mode === "sentence" && active ? language : textLanguage);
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
    onBuild(
      sentenceMode && prompt
        ? {
            language,
            templateId: templateFor(prompt.job),
            sectorId: prompt.sector,
            direct: true,
            ...(prompt.announcement ? { announcement: fillPrompt(prompt.announcement, { lang: languageName(language), when }) } : {}),
          }
        : { language: textLanguage, templateId: null },
    );
  };

  const composer = (
    <div>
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
        attachments={attachments}
        onAttachments={onAttachments}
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
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13.5px] transition-[background-color,border-color,color] ${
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
      {templates.map((t, i) => {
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
            disabled={routing}
            onClick={() => startFromCard(t.template_id)}
            className="group flex flex-col overflow-hidden rounded-[16px] border border-v-line bg-white text-left transition-[border-color,box-shadow] duration-200 hover:border-v-accent/45 hover:shadow-[0_10px_26px_-20px_rgba(31,78,232,.45)] focus-visible:border-v-accent focus-visible:shadow-[0_0_0_3px_rgba(31,78,232,.14)] focus-visible:outline-none active:border-v-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex min-h-[88px] items-end gap-2.5 border-b border-v-line/70 px-5 pb-3.5 pt-4">
              <span
                aria-hidden="true"
                className="text-[46px] font-medium leading-[.9] tracking-[-.04em] text-[#dde4fc] transition-colors duration-200 group-hover:text-v-accent group-focus-visible:text-v-accent group-active:text-v-accent"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="pb-[3px] text-[19px] font-medium tracking-[-.02em] text-v-fg">{JOB_WORD[t.job] ?? t.job}</span>
            </span>
            <span className="flex flex-1 flex-col gap-1.5 px-5 pb-4 pt-4">
              <span className="text-[15.5px] font-semibold leading-snug tracking-tight">{t.name}</span>
              <span className="text-[13.5px] leading-relaxed text-v-muted-2">{t.description}</span>
              {examples ? <span className="flex-1 pt-0.5 text-[12.5px] leading-relaxed text-v-muted">e.g. {examples}</span> : <span className="flex-1" />}
              <span className="mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-v-accent">
                Start with this {noun}
                <ArrowRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={2.25} />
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
      <section className="v-hero-bg relative isolate overflow-hidden border-b border-v-line">
        <div className="relative z-10 mx-auto flex w-full max-w-[1040px] flex-col items-center gap-4 px-4 pt-9 text-center sm:px-6 sm:pt-12">
          <span className="v-rise-in inline-flex items-center gap-2 rounded-full border border-v-line bg-white/80 py-1 pl-2.5 pr-3 text-[12px] font-semibold text-v-fg backdrop-blur-sm">
            <span aria-hidden="true" className="relative flex size-2">
              <span className="absolute inline-flex size-full rounded-full bg-v-success opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2 rounded-full bg-v-success" />
            </span>
            Live demo
          </span>
          <h1 className="v-rise-in m-0 text-[31px] font-bold leading-[1.1] tracking-[-1px] sm:text-[45px] sm:tracking-[-1.6px] lg:text-[54px] lg:tracking-[-2px]">
            <span className="block">Build a voice agent</span>
            <span className="block lg:whitespace-nowrap">
              that <CyclingPhrase pinned={pinnedPhrase} onTick={lift} />.
            </span>
          </h1>
          <p className="v-rise-in m-0 max-w-[60ch] text-[15px] leading-relaxed text-v-muted-2 sm:text-[16.5px]">
            <span className="font-semibold text-v-fg sm:block">Ready to talk in under a minute.</span> Give it a purpose, choose your language, and start
            talking.
          </p>
        </div>

        {/* The VoicEra mark's sound arcs rise from the box, behind the headline. */}
        <div className="v-rise-in relative mt-4 py-5 sm:mt-6" style={{ animationDelay: "0.06s" }}>
          <div className="relative mx-auto w-full max-w-[680px] px-4 sm:px-6">
            <SignalArcs pulse={pulse} />
            <div className="relative z-10">{composer}</div>
          </div>
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[1040px] flex-col gap-5 px-4 pb-14 pt-3 sm:px-6">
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
