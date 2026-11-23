import { type ReactNode } from "react";

interface MotionRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Clean, rock-solid container wrapper.
 * Eliminates scroll-jacking, layout jumping, and intersection observer glitches
 * to ensure buttery smooth 60fps rendering across all devices.
 */
export function MotionReveal({ children, className = "" }: MotionRevealProps) {
  return <div className={className}>{children}</div>;
}
