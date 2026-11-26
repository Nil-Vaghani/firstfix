import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

/**
 * Shared empty-state primitive (Phase A foundation).
 * Dashed container keeps it visually distinct from data cards.
 */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-border-hairline bg-surface p-8 text-center transition-colors">
      <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-body" aria-hidden="true">
        <Inbox className="h-5 w-5 text-body" />
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description && <p className="mt-1.5 text-sm text-body max-w-sm mx-auto leading-relaxed">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
