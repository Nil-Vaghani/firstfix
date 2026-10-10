"use client";

interface BooleanInputProps {
  checked: boolean;
  label: string;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * Input component for boolean checks (yes/no confirmation).
 * Full-row 44px+ touch target for gloved field use.
 */
export function BooleanInput({ checked, label, disabled, onChange }: BooleanInputProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 py-1 focus-within:ring-2 focus-within:ring-brand-200">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className="h-6 w-6 shrink-0 rounded border-slate-300 accent-brand-600 disabled:bg-slate-100"
      />
      <span className={`text-sm font-medium ${disabled ? "text-slate-400" : "text-slate-700"}`}>
        {label}
      </span>
    </label>
  );
}
