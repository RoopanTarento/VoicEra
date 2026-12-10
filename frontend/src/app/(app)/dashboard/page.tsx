"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AgentsHome } from "@/components/dashboard/AgentsHome";
import { CarriedAgentsDialog } from "@/components/dashboard/CarriedAgentsDialog";
import { usePermissions } from "@/components/PermissionsProvider";
import { useToast } from "@/components/ui/useToast";
import { claimBuiltAgents, type CarriedAgent } from "@/lib/carry-agents";
import { useSharedPhone } from "@/lib/shared-phone";

export default function DashboardPage() {
  const { notify, toastNode } = useToast();
  const router = useRouter();
  const { can, loaded } = usePermissions();
  const { phone: sharedPhone } = useSharedPhone();
  // Bumped after moving the visitor's agents here, so the list reloads with them.
  const [listKey, setListKey] = useState(0);
  // Agents that just moved in from the public builder: the "moved in" dialog,
  // then a highlight on their cards; "Call me now" opens the phone panel.
  const [carried, setCarried] = useState<CarriedAgent[]>([]);
  const [showCarried, setShowCarried] = useState(false);
  const [fresh, setFresh] = useState<string[]>([]);
  const [callAgentId, setCallAgentId] = useState<string | null>(null);

  // Arriving from the Package Builder after saving: confirm it (once). Arriving
  // from "Your sandbox" after agents moved in: highlight them (?fresh=…) and,
  // after "Call me now" there, open the phone panel (?call=…).
  const savedShown = useRef(false);
  useEffect(() => {
    if (savedShown.current) return;
    const params = new URLSearchParams(window.location.search);
    const saved = params.get("saved");
    const freshIds = (params.get("fresh") ?? "").split(",").filter(Boolean);
    const call = params.get("call");
    if (!saved && !freshIds.length && !call) return;
    savedShown.current = true;
    // Read once after hydration (the server never has the query string).
    if (saved) notify(`${saved.slice(0, 80)} is in your workspace`, "Give it a phone number, then start a campaign.");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (freshIds.length) setFresh(freshIds);
    if (call) setCallAgentId(call);
    router.replace("/dashboard");
  }, [notify, router]);

  // Someone who built agents before signing in (on this browser) lands here:
  // move them all into this workspace now, and show them arriving.
  const claimTried = useRef(false);
  useEffect(() => {
    if (!loaded || !can("agents:write") || claimTried.current) return;
    claimTried.current = true;
    claimBuiltAgents()
      .then(({ saved, failed }) => {
        if (saved.length) {
          setCarried(saved);
          setShowCarried(true);
          setFresh(saved.map((a) => a.agent_id));
          setListKey((k) => k + 1);
        } else if (failed) {
          notify("Some of your agents aren't saved yet", "They'll be saved the next time you open Agents.");
        }
      })
      .catch(() => {});
  }, [loaded, can, notify]);

  const callClosed = useCallback(() => setCallAgentId(null), []);

  return (
    <main className="flex w-full flex-col gap-6">
      <AgentsHome key={listKey} onNotify={notify} fresh={fresh} callAgentId={callAgentId} onCallClosed={callClosed} />
      {showCarried ? (
        <CarriedAgentsDialog
          agents={carried}
          sharedPhone={sharedPhone.enabled}
          onCallMe={
            can("calls:phone")
              ? (id) => {
                  setShowCarried(false);
                  setCallAgentId(id);
                }
              : undefined
          }
          onClose={() => setShowCarried(false)}
        />
      ) : null}
      {toastNode}
    </main>
  );
}
