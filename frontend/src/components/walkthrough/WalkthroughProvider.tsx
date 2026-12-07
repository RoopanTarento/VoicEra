"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PlayCircle, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { usePermissions } from "@/components/PermissionsProvider";
import { WALKTHROUGH_FINISH_HREF, WALKTHROUGH_STEPS } from "./steps";
import { consumeWalkthroughPending, readWalkthroughState, writeWalkthroughState } from "./storage";
import { WalkthroughOverlay } from "./WalkthroughOverlay";

interface WalkthroughContextValue {
  active: boolean;
  /** Re-launch the tour from the first step (e.g. from a "Walkthrough" nav item). */
  restart: () => void;
  skip: () => void;
}

const WalkthroughContext = createContext<WalkthroughContextValue>({
  active: false,
  restart: () => {},
  skip: () => {},
});

export function WalkthroughProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { can, loaded } = usePermissions();
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  // The page a step change is on its way to, so the "paused" pill doesn't
  // flash while that page loads. Cleared once we arrive.
  const [pending, setPending] = useState<string | null>(null);
  if (pending && pending === pathname) setPending(null);

  // Steps for pages this role can't open are left out, so the tour never
  // points at something that isn't there.
  const steps = useMemo(
    () => WALKTHROUGH_STEPS.filter((s) => !s.permission || !loaded || can(s.permission)),
    [can, loaded],
  );

  // Runs once per mount of the (app) layout — picks up a tour queued by
  // login/signup, or resumes one already in progress after a page reload.
  useEffect(() => {
    if (consumeWalkthroughPending()) {
      setActive(true);
      setStepIndex(0);
      writeWalkthroughState(true, 0);
      return;
    }
    const stored = readWalkthroughState();
    setActive(stored.active);
    setStepIndex(stored.step);
  }, []);

  function close() {
    setActive(false);
    setStepIndex(0);
    writeWalkthroughState(false, 0);
  }

  function restart() {
    setActive(true);
    setStepIndex(0);
    writeWalkthroughState(true, 0);
    // Callers send the browser to the first step's page.
    setPending(WALKTHROUGH_STEPS[0]!.page);
  }

  /** Move to a step, opening its page first when it lives elsewhere. */
  function go(index: number) {
    const step = steps[index];
    if (!step) return;
    setStepIndex(index);
    writeWalkthroughState(true, index);
    if (step.page !== pathname) {
      setPending(step.page);
      router.push(step.page);
    }
  }

  function advance() {
    if (stepIndex + 1 >= steps.length) {
      close();
      // Finished, not skipped: on to the first (or next) agent.
      router.push(WALKTHROUGH_FINISH_HREF);
      return;
    }
    go(stepIndex + 1);
  }

  function back() {
    if (stepIndex > 0) go(stepIndex - 1);
  }

  /** Leave the tour for one of the finish card's shortcuts. */
  function finishTo(href: string) {
    close();
    if (/^https?:/.test(href)) window.open(href, "_blank", "noopener");
    else router.push(href);
  }

  const index = Math.min(stepIndex, steps.length - 1);
  const currentStep = active ? steps[index] : undefined;
  const showOnThisPage = Boolean(currentStep && currentStep.page === pathname);
  // Wandered off mid-tour (clicked a link behind it, used the back button):
  // a small pill offers the way back instead of the tour vanishing.
  const paused = Boolean(currentStep && !showOnThisPage && pending !== currentStep.page);

  return (
    <WalkthroughContext.Provider value={{ active, restart, skip: close }}>
      {children}
      <AnimatePresence mode="wait">
        {showOnThisPage && currentStep ? (
          <WalkthroughOverlay
            key="walkthrough-overlay"
            step={currentStep}
            steps={steps}
            stepNumber={index + 1}
            totalSteps={steps.length}
            onAdvance={advance}
            onBack={back}
            onSkip={close}
            onFinishTo={finishTo}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {paused ? (
          <motion.div
            key="walkthrough-paused"
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25 }}
            className="fixed bottom-5 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-1 rounded-full bg-v-fg py-1.5 pl-4 pr-1.5 text-[13px] text-white shadow-[0_18px_40px_-12px_rgba(11,11,12,.5)]"
          >
            <span className="mr-2 text-white/70">
              Tour paused · step {index + 1} of {steps.length}
            </span>
            <button
              type="button"
              onClick={() => go(index)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-semibold text-v-fg transition-colors hover:bg-white/90"
            >
              <PlayCircle className="size-4" strokeWidth={2} aria-hidden />
              Resume
            </button>
            <button
              type="button"
              onClick={close}
              aria-label="End the tour"
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" strokeWidth={2} aria-hidden />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </WalkthroughContext.Provider>
  );
}

export function useWalkthrough() {
  return useContext(WalkthroughContext);
}
