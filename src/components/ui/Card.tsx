import type { ReactNode } from "react";

type CardPadding = "sm" | "md";

const PADDING_CLASSES: Record<CardPadding, string> = {
  sm: "p-3",
  md: "p-4",
};

interface CardProps {
  children: ReactNode;
  padding?: CardPadding;
  className?: string;
}

/**
 * Shared card primitive (Phase A foundation).
 * Single source for card borders, radius and padding.
 */
export function Card({ children, padding = "md", className = "" }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-sm ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
