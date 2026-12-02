"use client";

import { BuildChoices } from "@/components/dashboard/BuildChoices";

/** Home for an organisation with no agents yet: the two ways to build one. */
export function FirstAgentWelcome({ orgName, canBuild }: { orgName?: string; canBuild: boolean }) {
  return (
    <div className="flex flex-col gap-8 animate-v-rise">
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-v-accent">
          Agents{orgName ? ` · ${orgName}` : ""}
        </span>
        <h1 className="m-0 text-[30px] font-semibold leading-tight tracking-[-.6px] text-v-fg">Build your first agent</h1>
        <p className="m-0 max-w-[66ch] text-[15px] font-light leading-relaxed text-v-muted-2">
          A voice agent answers citizens over a phone call or in the browser, in any of 22+ Indian languages. Start from a
          sentence or a ready-made package, or set every detail yourself.
        </p>
      </div>
      {canBuild ? (
        <BuildChoices />
      ) : (
        <p className="m-0 rounded-[14px] border border-v-line bg-white px-6 py-5 text-[14px] text-v-muted-2">
          Your Super admin or an Admin builds the first agent. It will show up here once it&apos;s ready.
        </p>
      )}
    </div>
  );
}
