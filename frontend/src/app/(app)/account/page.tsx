import { redirect } from "next/navigation";

/** Your account now lives in Settings. */
export default function AccountPage() {
  redirect("/settings");
}
