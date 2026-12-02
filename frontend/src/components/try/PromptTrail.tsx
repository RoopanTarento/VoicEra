import { Check } from "lucide-react";

/** Above the questions when the agent started from a prompt: the prompt and
 * what was set up from it, in one compact line. The questions that follow are
 * only the ones the prompt didn't answer. */
export function PromptTrail({
  prompt,
  understood,
  remaining,
}: {
  prompt: string;
  /** e.g. ["Citizen helpline", "Power and water", "English"]. */
  understood: string[];
  /** Questions left, including the one on screen. */
  remaining: number;
}) {
  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pt-8 sm:px-6 sm:pt-10" aria-label="Set up from your prompt">
      <div className="v-rise-in flex flex-col gap-2.5 rounded-[14px] border border-v-line bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-v-accent text-white">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[13.5px] text-v-muted-2" title={prompt}>
            Set up from <span className="font-medium text-v-fg">&ldquo;{prompt}&rdquo;</span>
          </span>
          {understood.length ? (
            <span className="flex flex-wrap gap-1.5">
              {understood.map((u) => (
                <span key={u} className="rounded-[6px] border border-v-line bg-v-bg px-2 py-0.5 text-[12px] font-medium text-v-muted-2">
                  {u}
                </span>
              ))}
            </span>
          ) : null}
        </span>
        <span className="shrink-0 text-[12.5px] font-medium text-v-muted">
          {remaining > 1 ? `${remaining} questions left` : remaining === 1 ? "Last question" : ""}
        </span>
      </div>
    </div>
  );
}
