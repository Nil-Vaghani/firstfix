"use client";

import { useId, useState, useEffect, useRef } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Minus, Plus } from "lucide-react";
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
  const hasValue = localValue.trim() !== "" && numValue !== null && !Number.isNaN(numValue);
  const isValid =
    !localValue || (numValue !== null && !Number.isNaN(numValue) && min !== null && max !== null && numValue >= min && numValue <= max);
  const span = min !== null && max !== null ? max - min : 0;
  const isNearLimit =
    hasValue &&
    isValid &&
    min !== null &&
    max !== null &&
    span > 0 &&
    (numValue - min <= span * 0.05 || max - numValue <= span * 0.05);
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
        <div
          className={`flex items-center rounded-xl border bg-surface p-1 focus-within:ring-2 focus-within:ring-focus-ring ${
            !isValid && localValue
              ? "border-rework-rose"
              : isNearLimit
                ? "border-review-amber"
                : hasValue && isValid
                  ? "border-pass-green"
                  : "border-slate-300"
          }`}
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleStep(-step)}
            aria-label={`Decrease reading by ${step}`}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-slate-100 text-base font-bold text-ink transition-[background-color,color,transform] duration-150 hover:bg-slate-200 active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-5 w-5" strokeWidth={2.5} />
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
            className={`min-h-11 w-32 border-0 bg-transparent px-2 text-center text-lg font-bold tabular-nums text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring rounded-lg ${
              !isValid && localValue ? "text-rework-rose" : ""
            } ${disabled ? "text-body cursor-not-allowed" : ""}`}
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleStep(step)}
            aria-label={`Increase reading by ${step}`}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-slate-100 text-base font-bold text-ink transition-[background-color,color,transform] duration-150 hover:bg-slate-200 active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>
        {unit && (
          <span className="inline-flex min-h-11 items-center rounded-lg border border-border-hairline bg-surface-subtle px-3 py-1 text-sm font-semibold text-ink">
            {unit}
          </span>
        )}
      </div>
      <div id={hintId} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {range && <span className="font-medium tabular-nums text-body">{range}</span>}
        {!isValid && localValue && (
          <span role="alert" className="inline-flex items-center gap-1.5 font-semibold text-rework-rose">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {deReading.outOfRange}
          </span>
        )}
        {isValid && isNearLimit && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-review-amber">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Within range · near limit
          </span>
        )}
        {isValid && hasValue && !isNearLimit && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-pass-green">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Within range
          </span>
        )}
      </div>
    </div>
  );
}
