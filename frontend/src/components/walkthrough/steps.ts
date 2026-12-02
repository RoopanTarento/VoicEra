import type { WalkthroughStep } from "./types";

/** The first-login tour around Agents (after the Your sandbox page): the rail,
 * Agents, New agent, the sandbox limits and the profile. Finishing
 * it opens New agent. Tag targets with `data-tour="<id>"`; a step whose target
 * isn't on the page (an empty workspace has no agent list) shows centred. */
export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "intro",
    page: "/dashboard",
    presentation: "intro",
    title: "Your sandbox is ready.",
    body: "VoicEra builds voice agents that answer citizens over a phone call, in 22+ Indian languages. This tour takes about forty seconds; replay it any time from Walkthrough in the rail.",
  },
  {
    id: "sidebar-rail",
    page: "/dashboard",
    target: "sidebar-rail",
    title: "Everything is in the rail.",
    body: "Agents, knowledge, contact lists, campaigns and call history, then your members and integrations. It collapses when you need the room.",
    cardPlacement: "right-of-target",
    arrowFrom: "left",
    targetAnchor: "left-edge",
    arrowBow: -0.36,
  },
  {
    id: "nav-agents",
    page: "/dashboard",
    target: "nav-agents",
    title: "Every agent starts in Agents.",
    body: "Your agents live here, including the ones you built before signing up. Open one to edit it, test it or give it a number.",
    cardPlacement: "right-of-target",
    arrowFrom: "left",
    targetAnchor: "center",
    arrowBow: -0.2,
  },
  {
    id: "new-agent-button",
    page: "/dashboard",
    target: "new-agent-button",
    title: "Build from a prompt, a package or scratch.",
    body: "New agent opens the Package Builder (describe it in a sentence or pick a package) or a blank agent where you write the prompt and pick the providers yourself.",
    cardPlacement: "bottom-right",
    arrowFrom: "logo",
    targetAnchor: "bottom-center",
    arrowBow: 0.32,
  },
  {
    id: "nav-sandbox",
    page: "/dashboard",
    target: "nav-sandbox",
    title: "Know your limits.",
    body: "180 call minutes a day across browser and phone (up to 60 by phone), 5 calls at once, unlimited agents. Your sandbox shows what's used today and when it resets.",
    cardPlacement: "right-of-target",
    arrowFrom: "left",
    targetAnchor: "center",
    arrowBow: -0.2,
  },
  {
    id: "sidebar-profile",
    page: "/dashboard",
    target: "sidebar-profile",
    title: "You, your org, your theme.",
    body: "Your profile, your organisation's members and invites, and light or dark, all from the bottom of the rail. Next: your first agent.",
    cardPlacement: "above-target",
    arrowFrom: "bottom-left",
    targetAnchor: "center",
    arrowBow: 0.22,
  },
];

/** Where finishing the tour (not skipping it) takes you. */
export const WALKTHROUGH_FINISH_HREF = "/new-agent";
