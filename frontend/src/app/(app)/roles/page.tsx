import { redirect } from "next/navigation";

/** Roles & permissions now lives in Your account (the profile menu). */
export default function RolesPage() {
  redirect("/account?tab=roles");
}
