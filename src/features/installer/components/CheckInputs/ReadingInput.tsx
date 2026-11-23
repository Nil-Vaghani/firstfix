"use client";

import { useId, useState, useEffect, useRef } from "react";
import { Minus, Plus } from "lucide-react";
import { deReading, formatRange } from "@/lib/de";

interface ReadingInputProps {
  value: string | null;
  unit: string | null;
  min: number | null;
  max: number | null;
  disabled: boolean;
  onChange: (value: string) => void;
}

/**
 * Input component for numeric readings (e.g., temperature, pressure).
 * Includes tactile stepper buttons for gloved field technicians and
 * debounced dispatch to keep UI typing snappy and responsive.
 */
export function ReadingInput({
  value,
  unit,
  min,
  max,
  disabled,
  onChange,
}: ReadingInputProps) {
  const hintId = useId();
  const [prevValue, setPrevValue] = useState(value);
  const [localValue, setLocalValue] = useState(value ?? "");
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Adjust state when prop changes without cascading useEffect render
  if (value !== prevValue) {
    setPrevValue(value);
    setLocalValue(value ?? "");
  }

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const numValue = localValue ? parseFloat(localValue) : null;
  const isValid =
    !localValue || (numValue !== null && min !== null && max !== null && numValue >= min && numValue <= max);
  const range = formatRange(min, max, unit);
  const step = unit === "bar" || unit === "°C" ? 0.1 : 1;

  const handleInputChange = (newVal: string) => {
    setLocalValue(newVal);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      onChange(newVal);
    }, 350);
  };

  const handleBlur = () => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
      onChange(localValue);
    }
  };

  const handleStep = (delta: number) => {
    if (disabled) return;
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.(25);
      }
    } catch {
      // Ignore vibration errors on unsupported devices
    }

    const current = numValue ?? min ?? 0;
    const nextVal = (Math.round((current + delta) * 10) / 10).toString();
    setLocalValue(nextVal);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      onChange(nextVal);
    }, 300);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border border-slate-300/90 bg-white p-0.5 shadow-2xs focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20">
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleStep(-step)}
            aria-label={`Decrease reading by ${step}`}
            className="flex min-h-10 min-w-10 items-center justify-center rounded-md bg-slate-50 text-base font-bold text-slate-700 transition-all duration-150 hover:bg-emerald-50 hover:text-emerald-700 hover:scale-110 active:scale-90 active:bg-emerald-100 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-4 w-4" strokeWidth={2.5} />
          </button>
          <input
            type="number"
            inputMode="decimal"
            step={step}
            value={localValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onBlur={handleBlur}
            disabled={disabled}
            placeholder={deReading.placeholder}
            aria-label={deReading.inputLabel}
            aria-invalid={!isValid || undefined}
            aria-describedby={hintId}
            className={`min-h-10 w-28 border-0 bg-transparent px-2 text-center text-base font-semibold tabular-nums text-slate-900 transition-all focus:outline-none focus:ring-0 ${
              !isValid && localValue ? "text-rose-900" : ""
            } ${disabled ? "text-slate-400 cursor-not-allowed" : ""}`}
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleStep(step)}
            aria-label={`Increase reading by ${step}`}
            className="flex min-h-10 min-w-10 items-center justify-center rounded-md bg-slate-50 text-base font-bold text-slate-700 transition-all duration-150 hover:bg-emerald-50 hover:text-emerald-700 hover:scale-110 active:scale-90 active:bg-emerald-100 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
        {unit && (
          <span className="inline-flex min-h-9 items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {unit}
          </span>
        )}
      </div>
      <div id={hintId} className="flex flex-wrap items-center gap-2 text-xs">
        {range && <span className="font-medium text-slate-500">{range}</span>}
        {!isValid && localValue && (
          <span role="alert" className="inline-flex items-center gap-1 font-semibold text-rose-700">
            <span aria-hidden="true">⚠</span> {deReading.outOfRange}
          </span>
        )}
      </div>
    </div>
  );
}
