import { STATUS_LABEL, STATUS_TONE } from "@/lib/domain";

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        STATUS_TONE[status] ?? "bg-slate-100 text-slate-700 ring-slate-200"
      }`}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
