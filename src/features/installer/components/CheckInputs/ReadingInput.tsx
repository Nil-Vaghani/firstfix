"use client";

import { ChangeEvent } from "react";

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
 * Validates that the value is within min/max range in real-time.
 */
export function ReadingInput({
  value,
  unit,
  min,
  max,
  disabled,
  onChange,
}: ReadingInputProps) {
  const numValue = value ? parseFloat(value) : null;
  const isValid =
    !value || (numValue !== null && min !== null && max !== null && numValue >= min && numValue <= max);

  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        step="0.1"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Wert eingeben"
        className={`w-24 rounded border px-2 py-1 text-sm ${
          isValid
            ? "border-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            : "border-red-500 focus:border-red-600 focus:ring-2 focus:ring-red-100"
        } ${disabled ? "bg-slate-100 text-slate-400" : ""}`}
      />
      {unit && <span className="text-sm font-medium text-slate-600">{unit}</span>}
      {min !== null && max !== null && (
        <span className="text-xs text-slate-500">
          Soll: {min.toFixed(1)}–{max.toFixed(1)}
        </span>
      )}
      {!isValid && value && (
        <span className="text-xs font-medium text-red-600">Außerhalb Bereich</span>
      )}
    </div>
  );
}
