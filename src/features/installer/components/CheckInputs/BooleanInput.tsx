"use client";

interface BooleanInputProps {
  checked: boolean;
  label: string;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * Input component for boolean checks (yes/no confirmation).
 * Displays as a checkbox with clear label.
 */
export function BooleanInput({ checked, label, disabled, onChange }: BooleanInputProps) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
      />
      <span className={`text-sm font-medium ${disabled ? "text-slate-400" : "text-slate-700"}`}>
        {label}
      </span>
    </label>
  );
}
