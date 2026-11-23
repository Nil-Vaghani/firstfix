"use client";

import { ReactLenis } from "lenis/react";

/**
 * Inertia smooth-scroll provider specifically for public marketing pages.
 * Field mobile (/install) and Ops dashboard (/ops) intentionally retain
 * native 60fps instant scrolling with zero wheel interception.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  return (
    <ReactLenis
      root
      options={{
        lerp: 0.12,
        duration: 0.8,
        smoothWheel: true,
        wheelMultiplier: 1.1,
      }}
    >
      {children}
    </ReactLenis>
  );
}
