/** VoicEra's public links, as the website's footer has them
 * (https://voicerawebsite.vercel.app/). One place, so every footer agrees. */
const SITE = "https://voicerawebsite.vercel.app";

export interface SiteLink {
  label: string;
  href: string;
}

export const SITE_LINKS = {
  website: { label: "VoicEra", href: `${SITE}/` },
  docs: { label: "Docs", href: "https://voicera.gitbook.io/voicera-docs" },
  github: { label: "GitHub", href: "https://github.com/COSS-India/voicera_mono_repository" },
  community: { label: "Community", href: "https://voicera.discourse.group/" },
  linkedin: { label: "LinkedIn", href: "https://www.linkedin.com/in/voicera-coss" },
  contact: { label: "Contact", href: `${SITE}/contact` },
  terms: { label: "Terms & conditions", href: `${SITE}/terms` },
  privacy: { label: "Privacy policy", href: `${SITE}/privacy` },
} satisfies Record<string, SiteLink>;
