import { AudioLines, Brain, ChevronRight, Ear } from "lucide-react";

/** The one stack every sandbox agent runs on. */
export const FIXED_STACK = [
  { role: "Listens", kind: "ASR", name: "AI4Bharat Nemotron", providerId: "indic_nemotron", icon: Ear },
  { role: "Thinks", kind: "LLM", name: "Gemma 4", providerId: "openai_compatible", icon: Brain },
  { role: "Speaks", kind: "TTS", name: "Maya2", providerId: "maya2_native", icon: AudioLines },
] as const;

/** "Runs on": listen → think → speak, as one quiet line. */
export function FixedStack({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-2 px-4 ${className}`.trim()} aria-label="The fixed stack every sandbox agent runs on">
      <span className="mr-2 text-[12.5px] font-medium text-v-muted">Every agent runs on</span>
      {FIXED_STACK.map((s, i) => {
        const Icon = s.icon;
        return (
          <span key={s.kind} className="flex items-center gap-2">
            {i > 0 ? <ChevronRight className="size-3.5 text-v-faint" strokeWidth={2} aria-hidden="true" /> : null}
            <span className="inline-flex items-center gap-2 rounded-[8px] border border-v-line bg-white px-2.5 py-1" title={`${s.role}: ${s.kind}`}>
              <Icon className="size-3.5 text-v-accent" strokeWidth={2} aria-hidden="true" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-v-muted">{s.kind}</span>
              <span className="text-[13px] font-semibold">{s.name}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
