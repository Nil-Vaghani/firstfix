"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { reportError } from "@/lib/monitoring";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: "root", digest: error.digest });
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <div
        role="alert"
        className="w-full max-w-md rounded-2xl border border-danger-border bg-danger-bg p-6 text-center space-y-4"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-danger-border bg-surface text-rework-rose">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-heading font-bold text-ink">Something went wrong</h1>
        <p className="text-sm text-body">
          {process.env.NODE_ENV === "development" && error.message
            ? error.message
            : "An unexpected error occurred while loading this page."}
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-hairline bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-slate-50"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
