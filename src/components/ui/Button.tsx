import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "default" | "field";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-navy text-white hover:bg-slate-800 focus-visible:ring-focus-ring focus-visible:ring-offset-1 active:scale-[0.985] disabled:bg-slate-200 disabled:text-slate-500",
  secondary:
    "border border-border-hairline bg-surface text-ink hover:bg-slate-50 hover:border-slate-400 focus-visible:ring-focus-ring focus-visible:ring-offset-1 active:scale-[0.985] disabled:bg-slate-50 disabled:text-slate-500 disabled:border-slate-200",
  danger:
    "bg-rework-rose text-white hover:bg-rose-800 focus-visible:ring-focus-ring focus-visible:ring-offset-1 active:scale-[0.985] disabled:bg-slate-200 disabled:text-slate-500",
  ghost:
    "bg-transparent text-body hover:bg-slate-100 hover:text-ink focus-visible:ring-focus-ring active:scale-[0.985] disabled:text-slate-500",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  // Default ops density; field workflows should use "field" (min 44px target).
  default: "min-h-10 px-4 py-2 text-sm",
  field: "min-h-11 px-4 py-2.5 text-sm sm:text-base",
};

/**
 * Shared button primitive.
 * Consistent variants, tactile active state, visible focus ring,
 * and a `field` size guaranteeing 44px minimum touch target for field use.
 */
export function Button({
  variant = "primary",
  size = "default",
  loading = false,
  disabled,
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold tracking-tight transition-[background-color,border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 cursor-pointer disabled:cursor-not-allowed disabled:transform-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <>
          <svg
            className="h-4 w-4 animate-spin text-current opacity-80"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
          {children}
        </>
      ) : (
        children
      )}
    </button>
  );
}
