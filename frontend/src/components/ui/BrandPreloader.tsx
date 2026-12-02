import { LogoMark } from "@/components/ui/VoicEraMark";

/** The one VoicEra preloader, used everywhere something loads on a refresh
 * (the boot splash, the workspace's session check, the builder's catalogue).
 * Like a phone's start-up screen: the mark on a plain page, breathing, with
 * "VoicEra Sandbox" and a thin blue progress line. ``leaving`` plays the exit
 * (the mark grows and the page fades, as on X's launch screen). ``fullScreen``
 * (the default) covers the page; inline it sits in the content area, for loads
 * inside the app frame. Still when the user prefers reduced motion. */
export function BrandPreloader({ fullScreen = true, leaving = false }: { fullScreen?: boolean; leaving?: boolean }) {
  const body = (
    <span className="flex flex-col items-center gap-5">
      <span className={`v-boot-mark relative flex items-center justify-center ${leaving ? "v-boot-mark-out" : ""}`}>
        <span className="v-boot-halo absolute size-[88px] rounded-full bg-v-pale" aria-hidden="true" />
        <LogoMark size={fullScreen ? 64 : 52} className="relative" />
      </span>
      <span className={`flex flex-col items-center gap-3.5 transition-opacity duration-200 ${leaving ? "opacity-0" : "opacity-100"}`}>
        <span className="text-[17px] font-bold tracking-[-.3px] text-v-fg">
          VoicEra <span className="text-v-accent">Sandbox</span>
        </span>
        <span aria-hidden="true" className="h-[3px] w-[128px] overflow-hidden rounded-full bg-v-track">
          <span className="v-boot-line block h-full w-1/2 rounded-full bg-v-accent" />
        </span>
      </span>
    </span>
  );

  if (!fullScreen) {
    return (
      <div role="status" aria-label="Loading" className="flex flex-1 items-center justify-center py-24">
        {body}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading VoicEra Sandbox"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-v-bg transition-opacity duration-300 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {body}
    </div>
  );
}
