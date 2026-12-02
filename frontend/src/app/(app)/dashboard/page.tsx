"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AgentsHome } from "@/components/dashboard/AgentsHome";
import { usePermissions } from "@/components/PermissionsProvider";
import { useToast } from "@/components/ui/useToast";
import { claimBuiltAgents } from "@/lib/carry-agents";

export default function DashboardPage() {
  const { notify, toastNode } = useToast();
  const router = useRouter();
  const { can, loaded } = usePermissions();
  // Bumped after moving the visitor's agents here, so the list reloads with them.
  const [listKey, setListKey] = useState(0);

  // Arriving from the Package Builder after saving: confirm it (once).
  const savedShown = useRef(false);
  useEffect(() => {
    if (savedShown.current) return;
    const params = new URLSearchParams(window.location.search);
    const saved = params.get("saved");
    if (!saved) return;
    savedShown.current = true;
    notify(`${saved.slice(0, 80)} is in your workspace`, "Give it a phone number, then start a campaign.");
    router.replace("/dashboard");
  }, [notify, router]);

  // Someone who built agents before signing in (on this browser) lands here:
  // move them all into this workspace now.
  const claimTried = useRef(false);
  useEffect(() => {
    if (!loaded || !can("agents:write") || claimTried.current) return;
    claimTried.current = true;
    claimBuiltAgents()
      .then(({ saved, failed }) => {
        if (saved.length) {
          notify(
            saved.length === 1 ? `${saved[0].slice(0, 80)} is in your workspace` : `${saved.length} agents you built are in your workspace`,
            "Give them a phone number, then start a campaign.",
          );
          setListKey((k) => k + 1);
        } else if (failed) {
          notify("Some of your agents aren't saved yet", "They'll be saved the next time you open Agents.");
        }
      })
      .catch(() => {});
  }, [loaded, can, notify]);

  return (
    <main className="flex w-full flex-col gap-6">
      <AgentsHome key={listKey} onNotify={notify} />
      {toastNode}
    </main>
  );
}
