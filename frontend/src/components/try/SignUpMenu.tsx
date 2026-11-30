"use client";

import Link from "next/link";

/** The builder's top-right corner: one "Sign up" button. Hovering it (or
 * tabbing onto it) shows the sign-in link for people who already have an account. */
export function SignUpMenu() {
  return (
    <div className="group relative">
      <Link
        href="/signup"
        className="inline-flex items-center rounded-v-md bg-v-fg px-4 py-2 text-[14px] font-semibold text-white transition-colors hover:bg-v-accent focus-visible:bg-v-accent"
      >
        Sign up
      </Link>
      <div className="invisible absolute right-0 top-full z-30 pt-2 opacity-0 transition-[opacity,visibility] duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <p className="m-0 whitespace-nowrap rounded-v-md border border-v-line bg-white px-4 py-3 text-[13.5px] font-normal text-v-muted-2 shadow-[0_12px_32px_rgba(11,11,12,.10)]">
          Already have an account?{" "}
          <Link href="/signin" className="font-semibold text-v-accent hover:text-v-accent-deep">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
