/**
 * The landing page's ready-made prompts (build spec, "Landing page").
 *
 * Each prompt is a sentence with highlighted words the visitor can change in
 * place: the language ({lang}) and, for the power alert, the timing ({when}).
 * Prompts name only a language, never a place, so every one works in every
 * state. The text still goes to the router like a typed description; the
 * picked language and template are also sent as fixed facts, so the router
 * never has to guess them.
 */

/** Template jobs, as the catalogue names them ("CONNECT" has no template on
 * the server yet; its prompt still routes to the closest one). */
export type PromptJob = "ANSWER" | "INFORM" | "GUIDE" | "REMIND" | "COLLECT" | "RESOLVE" | "CONNECT";

export type SlotKind = "lang" | "when";

export interface LandingPrompt {
  id: string;
  job: PromptJob;
  /** The capsule under the box; null = reached only from its template card. */
  chip: string | null;
  /** The sentence, with {lang} and {when} where the highlighted words go. */
  text: string;
  /** The department the build spec gives this capsule (null = chosen in Q1).
   * Used when it exists on the server; otherwise the router's pick stands. */
  sector: string | null;
  /** What an announcement agent says, with {when} (announcements only). */
  announcement?: string;
}

export const WHEN_OPTIONS = ["tomorrow from 10 am to 2 pm", "this Saturday morning", "tonight after 11 pm"] as const;

export const LANDING_PROMPTS: readonly LandingPrompt[] = [
  {
    id: "health",
    job: "ANSWER",
    chip: "Answer health questions",
    text: "I want a friendly health helpline in {lang}. It should answer people’s questions about health services, from free treatment and health cards to vaccines, ambulances and finding the nearest hospital.",
    sector: "S-HEALTH",
  },
  {
    id: "class10",
    job: "GUIDE",
    chip: "Guide students after Class 10",
    text: "Build me an assistant in {lang} for students who just finished Class 10. It should explain their options in government colleges, check their documents one by one, and tell them where to apply.",
    sector: "S-EDU",
  },
  {
    id: "power",
    job: "INFORM",
    chip: "Warn people about power cuts",
    text: "Call households in the affected area to say the power will be off {when} for repair work. Tell them the exact timing and answer their questions, in {lang}.",
    sector: "S-POWER",
    announcement: "The power will be off {when} for repair work.",
  },
  {
    id: "polio",
    job: "REMIND",
    chip: "Remind parents about polio drops",
    text: "Call families a few days before their child’s next polio dose, in {lang}. Remind them of the date and the nearest health centre, and suggest another day if they can’t make it.",
    sector: "S-HEALTH",
  },
  {
    id: "bribe",
    job: "RESOLVE",
    chip: "Take bribe complaints safely",
    text: "I need an agent that listens, in {lang}, to people who were asked for a bribe at any government office. It should calmly note what happened, when and how much, and explain where the complaint will go.",
    sector: "S-VIGIL",
  },
  {
    id: "jobs",
    job: "CONNECT",
    chip: "Help people find jobs nearby",
    text: "Help people find work close to home, in {lang}. Ask about their skills and where they live, then suggest government job portals first and free job apps after that.",
    sector: "S-LABOUR",
  },
  {
    id: "survey",
    job: "COLLECT",
    chip: null,
    text: "Call people who recently used a government service and ask how it went, in {lang}. Ask four short questions, one at a time, note each answer, and thank them.",
    sector: null,
  },
];

/** The prompt a template card puts in the box. */
export const CARD_PROMPT: Record<string, string> = {
  ANSWER: "health",
  INFORM: "power",
  GUIDE: "class10",
  REMIND: "polio",
  COLLECT: "survey",
  RESOLVE: "bribe",
};

/** The headline's highlighted phrase: it cycles through these, and stops on
 * the job of the prompt the visitor picks. */
export const CYCLING_PHRASES = [
  "answers questions",
  "helps with applications",
  "makes announcements",
  "sends reminders",
  "finds help nearby",
  "runs surveys",
] as const;

export const JOB_PHRASE: Record<PromptJob, string> = {
  ANSWER: "answers questions",
  GUIDE: "helps with applications",
  INFORM: "makes announcements",
  REMIND: "sends reminders",
  CONNECT: "finds help nearby",
  COLLECT: "runs surveys",
  RESOLVE: "takes complaints",
};

export type Segment = { kind: "text"; text: string } | { kind: "slot"; slot: SlotKind; value: string };

export interface SlotValues {
  /** The language's name, as it reads in the sentence (e.g. "Kannada"). */
  lang: string;
  when: string;
}

export function promptById(id: string): LandingPrompt | undefined {
  return LANDING_PROMPTS.find((p) => p.id === id);
}

/** The slots a prompt has, in order (each kind at most once). */
export function slotsOf(text: string): SlotKind[] {
  const found: SlotKind[] = [];
  for (const m of text.matchAll(/\{(lang|when)\}/g)) {
    const slot = m[1] as SlotKind;
    if (!found.includes(slot)) found.push(slot);
  }
  return found;
}

/** The sentence as plain words and highlighted slots. */
export function segmentsOf(text: string, values: SlotValues): Segment[] {
  return text
    .split(/(\{(?:lang|when)\})/)
    .filter((part) => part !== "")
    .map((part): Segment => {
      const m = part.match(/^\{(lang|when)\}$/);
      return m ? { kind: "slot", slot: m[1] as SlotKind, value: values[m[1] as SlotKind] } : { kind: "text", text: part };
    });
}

/** The sentence with its slots filled in: what goes to the router. */
export function fillPrompt(text: string, values: SlotValues): string {
  return segmentsOf(text, values)
    .map((s) => (s.kind === "slot" ? s.value : s.text))
    .join("");
}
