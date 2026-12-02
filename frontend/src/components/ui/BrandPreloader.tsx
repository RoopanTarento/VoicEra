import { LogoMark } from "@/components/ui/VoicEraMark";

const BARS = [0.42, 0.72, 1, 0.68, 0.46];

/** The one VoicEra preloader, used everywhere something loads on a refresh
 * (the boot splash, the workspace's session check, the builder's catalogue).
 * ``fullScreen`` (the default) covers the page in brand blue; inline it sits
 * in the content area, for loads inside the app frame. No label: the same
 * mark wherever it shows. Still when the user prefers reduced motion. */
export function BrandPreloader({ fullScreen = true, leaving = false }: { fullScreen?: boolean; leaving?: boolean }) {
  const mark = (
    <span className="relative flex size-[112px] items-center justify-center">
      <span className={`absolute inset-0 rounded-[30px] animate-v-pulse motion-reduce:animate-none ${fullScreen ? "bg-white/25" : "bg-v-accent/25"}`} />
      <span
        className={`relative flex size-[112px] flex-col items-center justify-center gap-2.5 rounded-[30px] ${
          fullScreen ? "bg-white/10 ring-1 ring-white/25" : "bg-v-accent shadow-[var(--v-shadow-primary)]"
        }`}
      >
        <LogoMark size={46} white />
        <span aria-hidden="true" className="flex h-[18px] items-center gap-[3.5px]">
          {BARS.map((h, i) => (
            <span
              key={i}
              className="block w-[3.5px] origin-center rounded-full bg-white animate-v-bar motion-reduce:animate-none"
              style={{ height: 18 * h, animationDelay: `${i * 0.12}s` }}
            />
          ))}
        </span>
      </span>
    </span>
  );

  if (!fullScreen) {
    return (
      <div role="status" aria-label="Loading" className="flex flex-1 items-center justify-center py-24">
        {mark}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading VoicEra"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-v-accent text-white transition-opacity duration-300 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {mark}
      <span className="text-[19px] font-extrabold tracking-[-.4px]">VoicEra</span>
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden bg-white/15">
        <span className="v-boot-line block h-full w-1/3 bg-white/80" />
      </span>
    </div>
  );
}
