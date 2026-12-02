import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "VoicEra Sandbox · talk to an agent in a minute",
  description: "Describe a voice agent for any public service, or start from a template, and talk to it in under a minute. Free, no sign-up to start.",
};

export default function TryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
