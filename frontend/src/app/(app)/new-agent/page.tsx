"use client";

import { RequirePermission } from "@/components/PermissionsProvider";
import { BuildChoices } from "@/components/dashboard/BuildChoices";

/** "New agent": the Package Builder (a prompt or a package), or a blank agent from scratch. */
export default function NewAgentPage() {
  return (
    <RequirePermission permission="agents:write" what="create agents">
      <main className="mx-auto flex w-full max-w-[980px] flex-col gap-7 animate-v-rise">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-v-dim">New agent</span>
          <h1 className="text-[30px] font-extrabold leading-[1.1] tracking-[-.7px] text-v-fg">How do you want to start?</h1>
          <p className="m-0 text-[14.5px] font-light text-v-muted-2">
            Both end in the same place: an agent in Agents that you can test, give a number and use in campaigns.
          </p>
        </div>
        <BuildChoices />
      </main>
    </RequirePermission>
  );
}
