"use client";

import { usePathname } from "next/navigation";
import { PARTNERS } from "@/components/try/SiteFooter";

/** Full-height editors: a footer under them would only add a scroll bar. */
const FULL_HEIGHT = [/^\/agent-builder/, /^\/agent-creation/, /^\/agents\/[^/]+\/edit/];

/** The sandbox's footer: who VoicEra is from, in one quiet line at the end of
 * every page. The logos are drawn in grey so they never compete with the work. */
export function AppFooter() {
  const path = usePathname() ?? "";
  if (FULL_HEIGHT.some((re) => re.test(path))) return null;
  return (
    <footer className="mt-16 flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-v-line pt-5">
      <a
        href="https://ai4inclusion.org/"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2.5 text-[12px] text-v-muted opacity-80 transition-opacity hover:opacity-100"
      >
        An initiative of
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset */}
        <img src="/ai4i-logo-white.png" alt="AI4Inclusion" className="h-7 w-auto brightness-0 opacity-60" draggable={false} />
      </a>
      <ul aria-label="Partners" className="m-0 flex list-none flex-wrap items-center gap-x-7 gap-y-3 p-0">
        <li className="font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-v-muted">With</li>
        {PARTNERS.map((p) => (
          <li key={p.name}>
            <a href={p.href} target="_blank" rel="noreferrer" title={p.name} className="block opacity-50 transition-opacity hover:opacity-80">
              {/* eslint-disable-next-line @next/next/no-img-element -- static partner logo */}
              <img src={p.logo} alt={p.name} className={`w-auto brightness-0 ${p.app}`} draggable={false} />
            </a>
          </li>
        ))}
      </ul>
    </footer>
  );
}
