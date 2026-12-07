import { redirect } from "next/navigation";

/** Roles & permissions now lives in Settings. */
export default function RolesPage() {
  redirect("/settings?tab=roles");
}
