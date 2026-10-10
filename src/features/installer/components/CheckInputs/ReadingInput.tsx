"use client";

import { useId } from "react";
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
 * Range validity is display-only: out-of-range values are still saved
 * (server persists them) but never satisfy the domain verification gate.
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
  const numValue = value ? parseFloat(value) : null;
  const isValid =
    !value || (numValue !== null && min !== null && max !== null && numValue >= min && numValue <= max);
  const range = formatRange(min, max, unit);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          step="0.1"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={deReading.placeholder}
          aria-label={deReading.inputLabel}
          aria-invalid={!isValid || undefined}
          aria-describedby={hintId}
          className={`min-h-11 w-32 rounded-lg border px-3 text-base ${
            isValid
              ? "border-slate-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none"
              : "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200 focus:outline-none"
          } ${disabled ? "bg-slate-100 text-slate-400" : ""}`}
        />
        {unit && <span className="text-sm font-medium text-slate-600">{unit}</span>}
      </div>
      <p id={hintId} className="text-xs text-slate-500">
        {range}
        {!isValid && value && (
          <span role="alert" className="ml-2 text-sm font-medium text-rose-700">
            {deReading.outOfRange}
          </span>
        )}
      </p>
    </div>
  );
}
