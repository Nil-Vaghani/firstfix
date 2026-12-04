"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { reportError } from "@/lib/monitoring";

export default function OpsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: "ops", digest: error.digest });
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-xl rounded-xl border border-danger-border bg-danger-bg p-6 space-y-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rework-rose" aria-hidden="true" />
        <div>
          <h1 className="text-lg font-heading font-semibold text-ink">
            Unable to load operations dashboard
          </h1>
          <p className="mt-1 text-sm text-body">
            {process.env.NODE_ENV === "development" && error.message
              ? error.message
              : "An unexpected error occurred while loading portfolio metrics."}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        Try again
      </button>
    </div>
  );
}
