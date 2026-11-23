"use client";

import { useEffect, useRef, useState } from "react";

interface NumberTickerProps {
  value: number;
  direction?: "up" | "down";
  delay?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

/**
 * Number Ticker component.
 * Smoothly interpolates numeric values using exponential ease-out physics.
 */
export function NumberTicker({
  value,
  direction = "up",
  delay = 0,
  className = "",
  prefix = "",
  suffix = "",
  decimals = 0,
}: NumberTickerProps) {
  const [displayValue, setDisplayValue] = useState(direction === "down" ? value : 0);
  const currentValRef = useRef(direction === "down" ? value : 0);
  const startTime = useRef<number | null>(null);

  useEffect(() => {
    let animFrame: number;
    const fromVal = currentValRef.current;
    const toVal = value;
    const duration = 1200; // ms

    const timer = setTimeout(() => {
      const step = (timestamp: number) => {
        if (!startTime.current) startTime.current = timestamp;
        const progress = Math.min((timestamp - startTime.current) / duration, 1);
        // Exponential ease-out curve
        const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        const current = fromVal + (toVal - fromVal) * easeProgress;

        currentValRef.current = current;
        setDisplayValue(current);

        if (progress < 1) {
          animFrame = requestAnimationFrame(step);
        } else {
          startTime.current = null;
        }
      };
      animFrame = requestAnimationFrame(step);
    }, delay * 1000);

    return () => {
      clearTimeout(timer);
      if (animFrame) cancelAnimationFrame(animFrame);
    };
  }, [value, delay]);

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(displayValue);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
