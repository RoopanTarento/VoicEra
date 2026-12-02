"use client";

import { RequirePermission } from "@/components/PermissionsProvider";
import { BuildChoices } from "@/components/dashboard/BuildChoices";

/** "New agent": the Package Builder (a prompt or a package), or a blank agent from scratch. */
export default function NewAgentPage() {
  return (
    <RequirePermission permission="agents:write" what="create agents">
      <main className="mx-auto flex w-full max-w-[1040px] flex-col gap-8 pb-16 animate-v-rise">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] text-v-accent">New agent</span>
          <h1 className="m-0 text-[34px] font-extrabold leading-[1.05] tracking-[-1px] text-v-fg sm:text-[40px]">How do you want to start?</h1>
          <p className="m-0 max-w-[62ch] text-[15px] font-light text-v-muted-2">
            Both end in the same place: an agent in Agents that you can test, give a number and use in campaigns.
          </p>
        </div>
        <BuildChoices />
      </main>
    </RequirePermission>
  );
}
