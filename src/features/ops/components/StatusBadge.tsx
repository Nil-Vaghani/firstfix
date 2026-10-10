import { STATUS_LABEL, STATUS_TONE } from "@/lib/domain";
import { jobStatusLabelDe } from "@/lib/de";

interface StatusBadgeProps {
  status: string;
  /**
   * Display language. Defaults to English (ops). Installer UI passes
   * `"de"` for German labels; tones stay identical across locales.
   */
  lang?: "en" | "de";
}

export function StatusBadge({ status, lang = "en" }: StatusBadgeProps) {
  const label = lang === "de" ? jobStatusLabelDe(status) : (STATUS_LABEL[status] ?? status);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        STATUS_TONE[status] ?? "bg-slate-100 text-slate-700 ring-slate-200"
      }`}
    >
      {label}
    </span>
  );
}
