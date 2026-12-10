import { claimVisitorAgents, clearDemoDraft, readDemoDraft, saveTriedAgent } from "@/lib/api/try-agent";

const BUILT_KEY = "voicera.builtAgents";

/** An agent built before signing in, now in the workspace. */
export interface CarriedAgent {
  agent_id: string;
  name: string;
}

let inFlight: Promise<{ saved: CarriedAgent[]; failed: number }> | null = null;

/** Signed in: move every agent this browser built before signing in into the
 * workspace (the server keeps them per visitor; an older single draft kept in
 * this browser is saved too). Safe to call from several pages at once: one
 * request runs, and a second call later finds nothing left to move. */
export function claimBuiltAgents(): Promise<{ saved: CarriedAgent[]; failed: number }> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const saved: CarriedAgent[] = [];
    let failed = 0;
    try {
      const res = await claimVisitorAgents();
      saved.push(...res.saved.map((a) => ({ agent_id: a.agent_id, name: a.name })));
      failed += res.failed;
    } catch {
      failed += 0; // Nothing kept on the server for this browser, or the claim isn't available.
    }
    const legacy = readDemoDraft();
    if (legacy && !saved.length) {
      try {
        const one = await saveTriedAgent(legacy);
        saved.push({ agent_id: one.agent_id, name: one.name });
        clearDemoDraft();
      } catch {
        failed += 1;
      }
    } else if (legacy) {
      clearDemoDraft();
    }
    if (!failed) {
      try {
        localStorage.removeItem(BUILT_KEY);
      } catch {
        /* ignore */
      }
    }
    return { saved, failed };
  })().finally(() => {
    // Let a later page visit try again (for example after a failure).
    window.setTimeout(() => {
      inFlight = null;
    }, 1500);
  });
  return inFlight;
}
