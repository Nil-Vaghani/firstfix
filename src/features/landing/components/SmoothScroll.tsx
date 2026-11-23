/**
 * Clean native scroll pass-through.
 * Keeps standard 60/120fps browser scrolling with zero wheel interception
 * or momentum lag.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
