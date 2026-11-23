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
      className={`rounded-2xl border border-slate-200/85 bg-white/95 backdrop-blur-md shadow-[0_1px_0_0_rgba(255,255,255,0.95)_inset,0_1px_3px_0_rgba(15,23,42,0.03),0_6px_20px_-4px_rgba(15,23,42,0.04)] transition-all ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
