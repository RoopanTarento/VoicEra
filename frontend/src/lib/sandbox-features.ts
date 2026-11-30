import { BookOpen, Clock3, Languages, Layers, ListChecks, PhoneCall } from "lucide-react";

/** What a free sandbox account includes, for pages shown before sign-in (the
 * builder's overlay, the sign-in and sign-up carousel). These mirror the
 * server's defaults in apps/api/app/config.py (SANDBOX_*); once signed in, the
 * Your sandbox page reads the live values from GET /sandbox/limits. */
export const SANDBOX_FEATURES = [
  { icon: Clock3, title: "250 test minutes a day", note: "Per organisation, with up to 10 calls at once" },
  { icon: PhoneCall, title: "Test calls on your phone", note: "Your agent calls you; then give it a number" },
  { icon: Languages, title: "22+ languages", note: "Including every scheduled Indian language" },
  { icon: Layers, title: "Unlimited agents", note: "From ready-made packages or from scratch" },
  { icon: BookOpen, title: "Your own knowledge", note: "Add English PDFs, up to 25 MB each" },
  { icon: ListChecks, title: "Contact lists and campaigns", note: "Upload a CSV and call your list; invite your team" },
] as const;
