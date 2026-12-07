import type { LucideIcon } from "lucide-react";

/** Where on the tour card the dashed arrow originates. */
export type WalkthroughArrowFrom = "logo" | "left" | "top" | "bottom-left";

/** Where on the spotlight the arrow lands. */
export type WalkthroughTargetAnchor =
  | "center"
  | "left-edge"
  | "top-center"
  | "bottom-center";

/** Preferred placement of the tour card relative to its target. */
export type WalkthroughCardPlacement =
  | "right-of-target"
  | "below-target"
  | "bottom-right"
  | "above-target";

/** One step of the guided tour. The tour moves to `page` when the step
 * starts, spotlights `data-tour="<target>"` there, and shows the card beside
 * it. Steps without a `target` (or whose target never appears) show centred. */
export interface WalkthroughStep {
  id: string;
  page: string;
  title: string;
  body: string;
  /** Short chapter name shown above the title ("Connect", "Build"…). */
  chapter?: string;
  /** Icon for the card and the roadmap. */
  icon?: LucideIcon;
  /** Up to three "here you can" lines. */
  points?: string[];
  /** Set on the first step of a chapter: its name on the intro roadmap. */
  roadmap?: string;
  /** Skipped for a role without this permission (its page is hidden from them). */
  permission?: string;
  /** `data-tour` attribute on the spotlighted element; omit for intro steps. */
  target?: string;
  cardPlacement?: WalkthroughCardPlacement;
  arrowFrom?: WalkthroughArrowFrom;
  targetAnchor?: WalkthroughTargetAnchor;
  /** Curve strength; negative bows downward, positive upward. */
  arrowBow?: number;
  /** "intro" and "finish" are centred cards with no spotlight or arrow. */
  presentation?: "intro" | "finish" | "spotlight";
}
