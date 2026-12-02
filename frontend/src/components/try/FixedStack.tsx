import { AudioLines, Brain, Ear } from "lucide-react";

/** The one stack every sandbox agent runs on. */
export const FIXED_STACK = [
  { role: "Listens", kind: "ASR", name: "AI4Bharat Nemotron", providerId: "indic_nemotron", icon: Ear },
  { role: "Thinks", kind: "LLM", name: "OpenAI GPT-4.1", providerId: "openai", icon: Brain },
  { role: "Speaks", kind: "TTS", name: "Maya2", providerId: "maya2_native", icon: AudioLines },
] as const;

/** "Runs on": listen → think → speak, as three linked chips. */
export function FixedStack({ tone = "light", className = "" }: { tone?: "light" | "dark"; className?: string }) {
  const dark = tone === "dark";
  return (
    <div className={`flex flex-wrap items-center justify-center gap-2 ${className}`.trim()} aria-label="The fixed stack every sandbox agent runs on">
      <span className={`mr-1 font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] ${dark ? "text-white/55" : "text-v-muted"}`}>
        Runs on
      </span>
      {FIXED_STACK.map((s, i) => {
        const Icon = s.icon;
        return (
          <span key={s.kind} className="flex items-center gap-2">
            {i > 0 ? (
              <svg width="26" height="8" viewBox="0 0 26 8" aria-hidden="true">
                <line x1="1" y1="4" x2="25" y2="4" stroke={dark ? "rgba(147,180,255,.7)" : "#9db4f5"} strokeWidth="1.6" className="v-flow-dash" />
              </svg>
            ) : null}
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
                dark ? "border-white/15 bg-white/[.06] text-white" : "border-v-line bg-white text-v-fg shadow-[0_1px_0_rgba(20,22,26,.03)]"
              }`}
              title={`${s.role}: ${s.kind}`}
            >
              <Icon className={`size-3.5 ${dark ? "text-[#93b4ff]" : "text-v-accent"}`} strokeWidth={2} aria-hidden="true" />
              <span className={`font-mono text-[10px] font-semibold uppercase tracking-[.12em] ${dark ? "text-white/55" : "text-v-muted"}`}>{s.kind}</span>
              <span className="text-[13px] font-semibold tracking-tight">{s.name}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
