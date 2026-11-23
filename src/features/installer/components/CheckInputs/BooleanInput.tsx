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
      className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-all duration-200 ${
        checked
          ? "border-emerald-300 bg-emerald-50/50 shadow-xs ring-1 ring-emerald-500/20"
          : "border-slate-200/90 bg-slate-50/50 hover:bg-slate-100/70 hover:border-slate-300"
      } ${disabled ? "cursor-not-allowed opacity-60" : "active:scale-[0.99] hover:shadow-2xs"} focus-within:ring-2 focus-within:ring-emerald-500/30`}
    >
      <span className={`text-sm font-semibold tracking-tight ${disabled ? "text-slate-400" : checked ? "text-slate-900" : "text-slate-700"}`}>
        {label}
      </span>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-semibold ${checked ? "text-emerald-700" : "text-slate-400"}`}>
          {checked ? "Confirmed" : "Tap to confirm"}
        </span>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          className="h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600 accent-emerald-600 focus:ring-emerald-500 focus:ring-offset-0 disabled:bg-slate-100"
        />
      </div>
    </label>
  );
}
