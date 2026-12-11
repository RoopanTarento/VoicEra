/** Per-template wording for the demo builder's questions. The question titles
 * themselves (q1, q2, q3) come from the knowledge base's Templates tab. */

export type Job = "ANSWER" | "INFORM" | "GUIDE" | "REMIND" | "COLLECT" | "RESOLVE" | "CONNECT";

export interface QuestionCopy {
  /** Q1's own field, under the sector tiles. */
  field: { label: string; placeholder: string; long?: boolean; required?: boolean };
  /** The line under Q2's title. */
  q2Note: (sector: string) => string;
  /** Q2's own part, under the knowledge it answers from (none for ANSWER, whose Q2 is the knowledge). */
  q2Part?: string;
}

export const COPY: Record<Job, QuestionCopy> = {
  ANSWER: {
    field: { label: "In one line, what should it help with?", placeholder: "Not listed above? Just describe it here." },
    q2Note: (sector) =>
      `The built-in knowledge base for ${sector} is ready. Add your own document or website link if you like.`,
  },
  INFORM: {
    field: {
      label: "The announcement",
      placeholder: "What is happening, where and when, and what people should do. Paste it here.",
      long: true,
      required: true,
    },
    q2Note: (sector) =>
      `It gives the announcement, then answers questions from it and from the ${sector} knowledge you keep. Add your own document or link if you like.`,
    q2Part: "Who hears the announcement",
  },
  GUIDE: {
    field: { label: "Which service, in a few words?", placeholder: "e.g. income certificate, new water connection" },
    q2Note: (sector) =>
      `It answers from the ${sector} knowledge you keep, and walks people through the service you pick. The steps and documents come from the official process.`,
    q2Part: "The service it walks people through",
  },
  REMIND: {
    field: {
      label: "What's due, and by when?",
      placeholder: "e.g. Child's measles vaccine, due 28 Nov at PHC Hosakote",
      long: true,
      required: true,
    },
    q2Note: (sector) =>
      `If they ask a question, it answers from the ${sector} knowledge you keep. Then choose what it offers when someone can't make it.`,
    q2Part: "If they can't make it",
  },
  COLLECT: {
    field: { label: "What is it for?", placeholder: "e.g. Feedback after a hospital stay" },
    q2Note: (sector) =>
      `If someone asks a question, it answers from the ${sector} knowledge you keep. The survey questions below are a suggested set; the agent asks one per turn.`,
    q2Part: "Survey questions",
  },
  RESOLVE: {
    field: { label: "In one line, what kind of complaints?", placeholder: "e.g. Potholes and garbage in my ward" },
    q2Note: (sector) =>
      `It answers from the ${sector} knowledge you keep. Untick any complaint type it shouldn't take; each one goes to the office shown.`,
    q2Part: "Complaint types it takes",
  },
  CONNECT: {
    field: { label: "What kind of help, in a few words?", placeholder: "e.g. Jobs close to home for young people" },
    q2Note: (sector) =>
      `It suggests organisations in the caller's state, government first, and answers from the ${sector} knowledge you keep.`,
    q2Part: "Organisations it can suggest",
  },
};

export function jobOf(job: string): Job {
  return (["ANSWER", "INFORM", "GUIDE", "REMIND", "COLLECT", "RESOLVE", "CONNECT"] as const).includes(job as Job) ? (job as Job) : "ANSWER";
}

/** "Topics asked" values may be a list; show them on one line. */
export function showValue(value: string | string[] | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (Array.isArray(value)) return value.length ? value.join(" · ") : "—";
  const v = value.trim();
  if (!v) return "—";
  return v.length <= 3 && /^(yes|no)$/i.test(v) ? v[0].toUpperCase() + v.slice(1).toLowerCase() : v;
}
