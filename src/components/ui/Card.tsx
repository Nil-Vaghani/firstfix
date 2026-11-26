import type { ReactNode } from "react";

type CardPadding = "none" | "sm" | "md" | "lg";

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: "p-0",
  sm: "p-3 sm:p-3.5",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

interface CardProps {
  children: ReactNode;
  padding?: CardPadding;
  className?: string;
}

/**
 * Shared card primitive.
 * Single source for card borders, radius, hairline separation and padding.
 */
export function Card({ children, padding = "md", className = "" }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-border-hairline bg-surface transition-[border-color] ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
