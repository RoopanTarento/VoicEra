import { Sparkles } from "lucide-react";

/** Above the questions when the agent started from a prompt: what the visitor
 * asked for, and what was understood, as a short chat. The questions that
 * follow are only the ones the prompt didn't answer. */
export function PromptTrail({
  prompt,
  understood,
  remaining,
}: {
  prompt: string;
  /** e.g. ["Answer questions", "Electricity", "Kannada"]. */
  understood: string[];
  /** How many questions are left after this one, including it. */
  remaining: number;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3 px-4 pt-8 sm:px-6 sm:pt-10" aria-label="Your prompt">
      <div className="v-rise-in flex justify-end">
        <p className="m-0 max-w-[85%] rounded-[14px] rounded-br-[4px] bg-v-fg px-4 py-3 text-[15px] leading-relaxed text-white">{prompt}</p>
      </div>
      <div className="v-rise-in flex items-start gap-3" style={{ animationDelay: "0.12s" }}>
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-v-pale text-v-accent">
          <Sparkles className="size-4" strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="flex max-w-[85%] flex-col gap-2 rounded-[14px] rounded-tl-[4px] border border-v-line bg-white px-4 py-3">
          <span className="text-[15px] leading-relaxed">
            Got it.{" "}
            {remaining > 1 ? `${remaining} quick questions and your agent is ready.` : remaining === 1 ? "One quick question and your agent is ready." : "Your agent is ready to build."}
          </span>
          {understood.length ? (
            <span className="flex flex-wrap gap-1.5">
              {understood.map((u) => (
                <span key={u} className="rounded-[6px] border border-v-line bg-v-bg px-2 py-0.5 text-[12.5px] font-medium text-v-muted-2">
                  {u}
                </span>
              ))}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
