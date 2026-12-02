import Link from "next/link";
import { Ai4iInitiative, LogoMark } from "@/components/ui/VoicEraMark";
import { FIXED_STACK } from "@/components/try/FixedStack";
import { SANDBOX_FEATURES } from "@/lib/sandbox-features";
import { SITE_LINKS } from "@/lib/site-links";

/** Left half of sign-in and sign-up, in the sandbox.voicera.world brand blue
 * (ink into VoicEra blue, slowly shifting, with two soft drifting glows). It
 * shows, all at once, what the free sandbox includes: the figures mirror the
 * server's sandbox defaults (see lib/sandbox-features.ts). On narrow screens,
 * where this panel sits above the form, only the heading shows. */
export function AuthHero() {
  return (
    <div className="relative flex min-h-[340px] flex-col justify-between gap-10 overflow-hidden bg-[linear-gradient(152deg,#14121a_0%,#1e40af_58%,#3b82f6_100%)] bg-[length:220%_220%] px-6 py-8 text-white animate-v-grad motion-reduce:animate-none sm:px-10 sm:py-10">
      {/* Two soft glows drifting behind the content. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[160px] -top-[180px] size-[520px] rounded-full bg-[radial-gradient(circle,rgba(96,165,250,.38)_0%,rgba(96,165,250,0)_68%)] animate-v-drift motion-reduce:animate-none"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[240px] -left-[200px] size-[560px] rounded-full bg-[radial-gradient(circle,rgba(20,18,26,.62)_0%,rgba(20,18,26,0)_70%)] animate-v-drift-rev motion-reduce:animate-none"
      />
      {/* A faint dot grid, fading out towards the bottom. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(rgba(255,255,255,.14)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(180deg,#000_0%,transparent_75%)]"
      />

      <Link href="/" className="relative inline-flex w-fit items-center gap-3 text-white" aria-label="VoicEra home">
        <LogoMark size={40} white />
        <span className="text-[22px] font-semibold tracking-tight">VoicEra</span>
        <span className="rounded-[7px] bg-white/15 px-2 py-0.5 text-[12px] font-semibold ring-1 ring-white/25 backdrop-blur-sm">Sandbox</span>
      </Link>

      <section aria-label="What the free sandbox includes" className="relative flex max-w-[560px] flex-col gap-7">
        <div className="v-rise-in flex flex-col gap-3">
          <span className="flex items-center gap-2.5">
            <span className="relative flex size-2">
              <span className="absolute inset-0 rounded-full bg-[#93c5fd] animate-v-pulse motion-reduce:animate-none" />
              <span className="relative size-2 rounded-full bg-[#93c5fd]" />
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[.16em] text-white/75">The free sandbox</span>
          </span>
          <h1 className="m-0 text-[clamp(30px,3.2vw,46px)] font-bold leading-[1.06] tracking-[-.03em] text-balance">
            Talk to your agent in under a minute.
          </h1>
          <p className="m-0 max-w-[44ch] text-[16px] leading-relaxed text-white/75">
            Describe it in a sentence or start from a package, then test it in your browser or on your phone.
          </p>
        </div>

        <ul className="m-0 hidden list-none grid-cols-2 gap-2.5 p-0 lg:grid">
          {SANDBOX_FEATURES.map((f, i) => (
            <li
              key={f.stat}
              className="v-rise-in group flex items-center gap-3.5 rounded-[14px] bg-white/[.08] px-4 py-3.5 ring-1 ring-white/15 backdrop-blur-md transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-white/[.13]"
              style={{ animationDelay: `${0.08 + i * 0.06}s` }}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-white text-[#1e40af] shadow-[0_6px_16px_-6px_rgba(10,20,60,.55)]">
                <f.icon className="size-[18px]" strokeWidth={2.1} aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[17px] font-bold leading-tight tracking-[-.02em] tabular-nums">{f.stat}</span>
                <span className="text-[12.5px] leading-snug text-white/70">{f.note}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="v-rise-in hidden flex-wrap items-center gap-2 lg:flex" style={{ animationDelay: "0.5s" }}>
          <span className="mr-1 text-[12.5px] text-white/65">Every agent runs on</span>
          {FIXED_STACK.map((s) => (
            <span key={s.kind} className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0b1023]/35 px-2.5 py-1 text-[12.5px] ring-1 ring-white/15">
              <span className="font-mono text-[9.5px] font-medium uppercase tracking-[.1em] text-[#bfdbfe]">{s.kind}</span>
              <span className="font-semibold">{s.name}</span>
            </span>
          ))}
        </div>
      </section>

      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <Ai4iInitiative />
        <nav aria-label="VoicEra links" className="flex flex-wrap items-center gap-5 text-xs font-light">
          {[SITE_LINKS.docs, SITE_LINKS.github, SITE_LINKS.privacy, SITE_LINKS.terms].map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="text-white/75 hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
