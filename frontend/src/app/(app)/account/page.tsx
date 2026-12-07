"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { KeySquare, UserRound } from "lucide-react";
import { Account } from "@/components/dashboard/Account";
import { Roles } from "@/components/dashboard/Roles";
import { useToast } from "@/components/ui/useToast";

const TABS = [
  { id: "account", label: "Profile", icon: UserRound },
  { id: "roles", label: "Roles & permissions", icon: KeySquare },
] as const;

type TabId = (typeof TABS)[number]["id"];

function AccountBody() {
  const params = useSearchParams();
  const tab: TabId = params.get("tab") === "roles" ? "roles" : "account";
  const { notify, toastNode } = useToast();

  return (
    <main className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-semibold tracking-tight">Your account</h1>
        <p className="max-w-[62ch] text-sm font-light leading-relaxed text-v-muted">
          Your profile and organisations, and what each role in your organisation can do.
        </p>
      </div>

      <nav aria-label="Account sections" className="flex items-center gap-1 border-b border-v-line">
        {TABS.map((t) => {
          const on = t.id === tab;
          return (
            <Link
              key={t.id}
              href={t.id === "account" ? "/account" : `/account?tab=${t.id}`}
              aria-current={on ? "page" : undefined}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 pb-3 pt-1 text-[14px] font-medium transition-colors ${
                on ? "border-v-fg text-v-fg" : "border-transparent text-v-muted hover:text-v-fg"
              }`}
            >
              <t.icon className="size-4" strokeWidth={1.8} aria-hidden />
              {t.label}
            </Link>
          );
        })}
      </nav>

      {tab === "roles" ? <Roles embedded /> : <Account onNotify={notify} />}
      {toastNode}
    </main>
  );
}

/** Your account, opened from the profile menu at the foot of the rail:
 * your profile and organisations, and Roles & permissions. */
export default function AccountPage() {
  return (
    <Suspense fallback={null}>
      <AccountBody />
    </Suspense>
  );
}
