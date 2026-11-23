import { STATUS_LABEL, STATUS_TONE } from "@/lib/domain";
import { jobStatusLabelDe } from "@/lib/de";

const STATUS_DOT: Record<string, string> = {
  ASSIGNED: "bg-slate-400",
  IN_PROGRESS: "bg-sky-500",
  SUBMITTED: "bg-amber-500",
  REWORK: "bg-rose-500 animate-pulse",
  VERIFIED: "bg-emerald-500",
  CLOSED: "bg-emerald-600",
};

interface StatusBadgeProps {
  status: string;
  /**
   * Display language. Defaults to English.
   */
  lang?: "en" | "de";
}

export function StatusBadge({ status, lang = "en" }: StatusBadgeProps) {
  const label = lang === "de" ? jobStatusLabelDe(status) : (STATUS_LABEL[status] ?? status);
  const dotColor = STATUS_DOT[status] ?? "bg-slate-400";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tracking-tight ring-1 ring-inset transition-all duration-150 hover:scale-105 cursor-default ${
        STATUS_TONE[status] ?? "bg-slate-100 text-slate-700 ring-slate-200"
      }`}
    >
      <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
      {label}
    </span>
  );
}
