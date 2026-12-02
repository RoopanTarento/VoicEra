import { AudioLines, Brain, Ear, PhoneCall, UserRound } from "lucide-react";
import { FIXED_STACK } from "@/components/try/FixedStack";

const [ASR, LLM, TTS] = FIXED_STACK;

const STAGES = [
  { icon: PhoneCall, label: "Caller speaks", kind: null, name: "Browser or phone" },
  { icon: Ear, label: "Listens", kind: ASR.kind, name: ASR.name },
  { icon: Brain, label: "Thinks", kind: LLM.kind, name: LLM.name },
  { icon: AudioLines, label: "Speaks", kind: TTS.kind, name: TTS.name },
  { icon: UserRound, label: "Caller hears", kind: null, name: "In their language" },
] as const;

/** The stack every sandbox agent runs on, as a live pipeline: a blue pulse
 * runs from the caller through listen → think → speak and back to the caller,
 * lighting each stage as it passes. Above the footer on the public builder. */
export function VoicePipeline() {
  return (
    <section aria-label="The voice stack" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
      <div className="relative overflow-hidden rounded-[22px] bg-[#14161a] px-6 py-10 text-white sm:px-10 sm:py-12">
        {/* A faint grid, as on a schematic. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[.35] [background-image:linear-gradient(rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.05)_1px,transparent_1px)] [background-size:36px_36px]"
        />

        <div className="relative flex flex-col gap-3">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[.16em] text-[#9db3ff]">The voice stack</span>
          <h2 className="m-0 max-w-[22ch] text-[28px] font-bold leading-[1.12] tracking-[-.6px] sm:text-[36px]">
            Every agent listens, thinks and speaks on one stack.
          </h2>
          <p className="m-0 max-w-[56ch] text-[15px] leading-relaxed text-white/60">
            Indian speech recognition, a reasoning model and natural Indian voices, wired together for you. Nothing to set up.
          </p>
        </div>

        <div className="relative mt-10 rounded-[18px] border border-white/10 bg-white/[.03] px-4 py-8 sm:px-8">
          {/* The line the pulse runs along (desktop: across the stage centres). */}
          <div aria-hidden="true" className="absolute left-[10%] right-[10%] top-[60px] hidden h-px bg-white/12 md:block">
            <span className="v-pipe-trail absolute inset-0 bg-gradient-to-r from-[#1f4ee8]/0 via-[#1f4ee8]/70 to-[#8fa8ff]" />
            <span className="v-pipe-pulse absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgba(31,78,232,.45),0_0_18px_4px_rgba(143,168,255,.8)]" />
          </div>

          <ol className="relative m-0 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-5 md:gap-2">
            {STAGES.map((s, i) => (
              <li key={s.label} className="flex items-center gap-4 md:flex-col md:gap-3 md:text-center">
                <span
                  className="v-pipe-node relative flex size-[56px] shrink-0 items-center justify-center rounded-[16px] border border-white/10 bg-white/[.04] text-white/75"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <s.icon className="size-[22px]" strokeWidth={1.8} aria-hidden="true" />
                  <span className="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-[#14161a] font-mono text-[9.5px] font-medium text-white/60 ring-1 ring-white/15">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </span>
                <span className="flex flex-col gap-1 md:items-center">
                  <span className="text-[14.5px] font-semibold">{s.label}</span>
                  <span className="flex items-center gap-1.5 text-[12.5px] text-white/55">
                    {s.kind ? <span className="font-mono text-[10px] font-medium uppercase tracking-[.1em] text-[#9db3ff]">{s.kind}</span> : null}
                    {s.name}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
