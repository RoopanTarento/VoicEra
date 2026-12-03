import { BookOpen, Clock3, Languages, Layers, Megaphone, PhoneCall } from "lucide-react";

/** What a free sandbox account includes, for pages shown before sign-in (the
 * builder's pop-up). These mirror the sandbox limits in the PRD and the
 * server's defaults (apps/api/app/config.py, SANDBOX_*); once signed in, the
 * Your sandbox page reads the live values from GET /sandbox/limits. */
export const SANDBOX_FEATURES = [
  { icon: Clock3, stat: "180 min", note: "of test calls a day, browser and phone", tint: "bg-[#eaf0ff] text-[#1f4ee8]" },
  { icon: PhoneCall, stat: "60 min", note: "of those by phone, to any Indian mobile", tint: "bg-[#e7f8f1] text-[#047857]" },
  { icon: Languages, stat: "11", note: "Indian languages, listening to speaking", tint: "bg-[#fff4e5] text-[#b45309]" },
  { icon: Layers, stat: "No limit", note: "on agents, from a prompt or a package", tint: "bg-[#f3edff] text-[#6d28d9]" },
  { icon: BookOpen, stat: "25 MB", note: "English PDFs it answers from", tint: "bg-[#eaf0ff] text-[#1f4ee8]" },
  { icon: Megaphone, stat: "Campaigns", note: "call a list of up to 10 numbers", tint: "bg-[#fdecf4] text-[#be185d]" },
] as const;
