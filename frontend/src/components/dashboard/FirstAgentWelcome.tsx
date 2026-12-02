"use client";

import { BuildChoices } from "@/components/dashboard/BuildChoices";

/** Home for an organisation with no agents yet: the two ways to build one. */
export function FirstAgentWelcome({ orgName, canBuild }: { orgName?: string; canBuild: boolean }) {
  return (
    <div className="flex flex-col gap-8 animate-v-rise">
      <div className="flex flex-col gap-2">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[.16em] text-v-accent">
          Agents{orgName ? ` · ${orgName}` : ""}
        </span>
        <h1 className="m-0 text-[34px] font-extrabold leading-[1.05] tracking-[-1px] text-v-fg sm:text-[40px]">Build your first agent</h1>
        <p className="m-0 max-w-[66ch] text-[15px] font-light leading-relaxed text-v-muted-2">
          A voice agent answers citizens over a phone call or in the browser, in any of 22+ Indian languages. Start from a
          sentence or a ready-made package, or set every detail yourself.
        </p>
      </div>
      {canBuild ? (
        <BuildChoices />
      ) : (
        <p className="m-0 rounded-[20px] border border-v-line bg-white px-6 py-5 text-[14px] text-v-muted-2">
          Your Super admin or an Admin builds the first agent. It will show up here once it&apos;s ready.
        </p>
      )}
    </div>
  );
}
