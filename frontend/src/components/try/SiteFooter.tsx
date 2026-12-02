import { Ai4iInitiative, LogoMark } from "@/components/ui/VoicEraMark";
import { SITE_LINKS } from "@/lib/site-links";

const COLUMNS = [
  { title: "Build", links: [SITE_LINKS.docs, SITE_LINKS.github] },
  { title: "Community", links: [SITE_LINKS.community, SITE_LINKS.linkedin] },
  { title: "VoicEra", links: [SITE_LINKS.website, SITE_LINKS.contact] },
];

/** The public pages' footer: the same links as the VoicEra website. */
export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-[#14121a] text-white">
      <span aria-hidden="true" className="v-dotgrid-light pointer-events-none absolute inset-0" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-56 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(31,78,232,.45),transparent_65%)]"
      />
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 pb-8 pt-14">
        <div className="flex flex-wrap items-start justify-between gap-10">
          <div className="flex max-w-[34ch] flex-col gap-5">
            <a href={SITE_LINKS.website.href} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-3">
              <LogoMark size={36} white />
              <span className="text-[21px] font-semibold tracking-tight">VoicEra</span>
            </a>
            <p className="m-0 text-[14px] font-light leading-relaxed text-white/65">
              Enabling a voice-first future for governance. Open source, in every scheduled Indian language.
            </p>
            <Ai4iInitiative />
          </div>
          <nav aria-label="VoicEra links" className="grid grid-cols-2 gap-x-14 gap-y-8 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <div key={col.title} className="flex flex-col gap-3">
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] text-white/45">{col.title}</span>
                {col.links.map((l) => (
                  <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="text-[14px] text-white/80 transition-colors hover:text-white">
                    {l.label}
                  </a>
                ))}
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-[13px] text-white/55">
          <span>© 2026 VoicEra</span>
          <span className="flex gap-6">
            <a href={SITE_LINKS.terms.href} target="_blank" rel="noreferrer" className="hover:text-white">
              {SITE_LINKS.terms.label}
            </a>
            <a href={SITE_LINKS.privacy.href} target="_blank" rel="noreferrer" className="hover:text-white">
              {SITE_LINKS.privacy.label}
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
