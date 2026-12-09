import { Ai4iInitiative, LogoMark } from "@/components/ui/VoicEraMark";
import { SITE_LINKS } from "@/lib/site-links";

const COLUMNS = [
  { title: "Build", links: [SITE_LINKS.docs, SITE_LINKS.github] },
  { title: "Community", links: [SITE_LINKS.community, SITE_LINKS.linkedin] },
  { title: "VoicEra", links: [SITE_LINKS.website, SITE_LINKS.contact] },
];

/** The institutions VoicEra is built with, as on the VoicEra website's About page. */
const PARTNERS = [
  { name: "AI4Inclusion", role: "The programme VoicEra is built under", href: "https://ai4inclusion.org/", logo: "/partners/ai4inclusion.png", img: "h-[50px]" },
  { name: "EkStep Foundation", role: "Co-founder of COSS", href: "https://ekstep.org/", logo: "/partners/ekstep.png", img: "h-[34px]" },
  { name: "Centre for Open Societal Systems", role: "Host institution", href: "https://coss.org.in/", logo: "/partners/coss.png", img: "h-[54px] rounded-[6px]" },
  { name: "IIIT Bangalore", role: "Academic home of COSS", href: "https://www.iiitb.ac.in/", logo: "/partners/iiitb.png", img: "h-[42px]" },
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
        <section aria-labelledby="footer-partners" className="flex flex-col gap-5 border-t border-white/10 pt-9">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <h2 id="footer-partners" className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] text-white/45">
              In partnership with
            </h2>
            <p className="m-0 max-w-[52ch] text-[13px] font-light text-white/45">Built with institutions working on inclusive digital public infrastructure.</p>
          </div>
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4">
            {PARTNERS.map((p) => (
              <li key={p.name}>
                <a
                  href={p.href}
                  target="_blank"
                  rel="noreferrer"
                  title={p.name}
                  className="group flex h-full flex-col overflow-hidden rounded-[16px] bg-white/[.04] ring-1 ring-white/10 transition duration-200 hover:-translate-y-0.5 hover:ring-[#8fa8ff]/60 hover:shadow-[0_12px_32px_-12px_rgba(31,78,232,.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8fa8ff]"
                >
                  <span className="flex h-[92px] items-center justify-center bg-white px-5">
                    {/* eslint-disable-next-line @next/next/no-img-element -- static partner logo */}
                    <img src={p.logo} alt={p.name} className={`w-auto max-w-full object-contain ${p.img}`} draggable={false} />
                  </span>
                  <span className="flex flex-1 flex-col gap-0.5 px-4 py-3">
                    <span className="text-[13.5px] font-semibold leading-snug text-white/90">{p.name}</span>
                    <span className="text-[12px] font-light leading-snug text-white/50 transition-colors group-hover:text-white/70">{p.role}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="m-0 text-[11.5px] text-white/35">Logos belong to their respective organisations and link to their official sites.</p>
        </section>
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
