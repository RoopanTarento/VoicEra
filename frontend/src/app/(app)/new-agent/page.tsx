"use client";

import Link from "next/link";
import { ArrowRight, Check, Package, PenLine } from "lucide-react";
import { RequirePermission } from "@/components/PermissionsProvider";

const CHOICES = [
  {
    href: "/package-builder",
    icon: Package,
    tag: "Recommended",
    title: "Package Builder",
    body: "Start from a ready-made package: verified knowledge and question flows for a department, set up in four questions.",
    points: ["Talk to it in the browser or on your phone", "Saved to Agents when it sounds right", "About two minutes"],
  },
  {
    href: "/agent-creation?full=1",
    icon: PenLine,
    tag: "Full control",
    title: "Start from scratch",
    body: "Write the prompt and greeting, choose the speech, AI and voice providers, and set the delivery yourself.",
    points: ["Your own prompt and knowledge base", "Any provider your workspace has connected", "Phone number and call settings"],
  },
] as const;

/** "New agent": the Package Builder, or the full setup from scratch. */
export default function NewAgentPage() {
  return (
    <RequirePermission permission="agents:write" what="create agents">
      <main className="mx-auto flex w-full max-w-[980px] flex-col gap-7 animate-v-rise">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-v-dim">New agent</span>
          <h1 className="text-[30px] font-extrabold leading-[1.1] tracking-[-.7px] text-v-fg">How do you want to start?</h1>
          <p className="m-0 text-[14.5px] font-light text-v-muted-2">Both end in the same place: an agent in Agents that you can test, give a number and use in campaigns.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CHOICES.map((c, i) => (
            <Link
              key={c.href}
              href={c.href}
              className={`group flex flex-col gap-4 rounded-v-xl border bg-white p-6 transition-colors hover:border-v-fg sm:p-7 ${
                i === 0 ? "border-v-accent shadow-[0_0_0_4px_rgba(31,78,232,0.08)]" : "border-v-line"
              }`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className={`flex size-11 items-center justify-center rounded-full ${i === 0 ? "bg-v-accent text-white" : "bg-v-pale text-v-fg"}`}>
                  <c.icon className="size-5" strokeWidth={1.8} />
                </span>
                <span className="rounded-v-sm bg-v-pale px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-v-muted-2">{c.tag}</span>
              </span>
              <span className="flex flex-col gap-1.5">
                <span className="text-[21px] font-semibold tracking-tight">{c.title}</span>
                <span className="text-[14px] font-light leading-relaxed text-v-muted-2">{c.body}</span>
              </span>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {c.points.map((p) => (
                  <li key={p} className="flex items-center gap-2 text-[13.5px] text-v-body">
                    <Check className="size-3.5 shrink-0 text-v-accent" strokeWidth={2.6} />
                    {p}
                  </li>
                ))}
              </ul>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-[14.5px] font-semibold text-v-accent group-hover:text-v-accent-deep">
                {i === 0 ? "Open the Package Builder" : "Start from scratch"}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
              </span>
            </Link>
          ))}
        </div>
      </main>
    </RequirePermission>
  );
}
