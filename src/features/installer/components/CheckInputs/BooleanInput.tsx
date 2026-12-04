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
    <label
      className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-[border-color,background-color,transform] duration-200 ${
        checked
          ? "border-success-border bg-success-bg/70"
          : "border-border-hairline bg-surface-subtle hover:bg-slate-100/70 hover:border-slate-300"
      } ${disabled ? "cursor-not-allowed opacity-60" : "active:scale-[0.99]"} focus-within:ring-2 focus-within:ring-focus-ring`}
    >
      <span className={`text-sm font-semibold tracking-tight ${disabled ? "text-body" : "text-ink"}`}>
        {label}
      </span>
      <div className="flex items-center gap-2.5">
        <span className={`text-sm font-semibold ${checked ? "text-pass-green" : "text-body"}`}>
          {checked ? "Confirmed" : "Tap to confirm"}
        </span>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          className="h-6 w-6 shrink-0 rounded border-slate-300 text-pass-green accent-pass-green focus-visible:ring-focus-ring disabled:bg-slate-100"
        />
      </div>
    </label>
  );
}
