import { Ai4iInitiative, LogoMark } from "@/components/ui/VoicEraMark";
import { SITE_LINKS } from "@/lib/site-links";

const COLUMNS = [
  { title: "Build", links: [SITE_LINKS.docs, SITE_LINKS.github] },
  { title: "Community", links: [SITE_LINKS.community, SITE_LINKS.linkedin] },
  { title: "VoicEra", links: [SITE_LINKS.website, SITE_LINKS.contact] },
];

/** The institutions VoicEra is built with, as on the VoicEra website.
 * AI4Inclusion isn't listed: it appears once, as "An initiative of". */
export const PARTNERS = [
  { name: "EkStep Foundation", href: "https://ekstep.org/", logo: "/partners/ekstep-white.png", h: "h-6", app: "h-4" },
  { name: "Centre for Open Societal Systems", href: "https://coss.org.in/", logo: "/partners/coss-white.png", h: "h-11", app: "h-7" },
  { name: "IIIT Bangalore", href: "https://www.iiitb.ac.in/", logo: "/partners/iiitb-white.png", h: "h-10", app: "h-6" },
];

/** The public pages' footer: the same links as the VoicEra website. */
export function SiteFooter() {
  return (
    <footer className="bg-[#14161a] text-white">
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 pb-8 pt-14">
        <div className="flex flex-wrap items-start justify-between gap-10">
          <div className="flex max-w-[34ch] flex-col gap-5">
            <a href={SITE_LINKS.website.href} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-3">
              <LogoMark size={36} white />
              <span className="text-[21px] font-semibold tracking-tight">VoicEra</span>
            </a>
            <p className="m-0 text-[14px] font-light leading-relaxed text-white/65">
              Enabling a voice-first future for governance. Open source, in 11 Indian languages.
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
        <ul aria-label="Partners" className="m-0 flex list-none flex-wrap items-center gap-x-10 gap-y-6 border-t border-white/10 p-0 pt-8">
          {PARTNERS.map((p) => (
            <li key={p.name}>
              <a href={p.href} target="_blank" rel="noreferrer" title={p.name} className="block opacity-60 transition-opacity hover:opacity-100">
                {/* eslint-disable-next-line @next/next/no-img-element -- static partner logo */}
                <img src={p.logo} alt={p.name} className={`w-auto ${p.h}`} draggable={false} />
              </a>
            </li>
          ))}
        </ul>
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
