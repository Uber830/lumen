import type { ReactNode } from "react";

import { StatusPill } from "@/components/ui-kit";

/** A state badge: the design-system pill with its coloured dot — never text alone. */

const toneMap = {
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
  neutral: "muted",
} as const;

type Tone = keyof typeof toneMap;

export function StatusBadge({
  children,
  tone = "neutral",
  className,
}: {
  /**
   * The text of the badge. It can carry an icon next to the word: the
   * word is not turned into a string, so the icon is drawn.
   */
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return <StatusPill label={children} tone={toneMap[tone]} className={className} />;
}
