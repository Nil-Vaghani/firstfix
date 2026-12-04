"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { reportError } from "@/lib/monitoring";

export default function InstallError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: "install", digest: error.digest });
  }, [error]);

  const isAuthError =
    error.message?.includes("Insufficient permissions") ||
    error.message?.includes("Unauthorized") ||
    error.digest?.includes("FORBIDDEN");

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-border-hairline bg-surface p-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-warning-border bg-warning-bg text-review-amber">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-ink">
          {isAuthError ? "Sign In Required" : "Unable to load Installer View"}
        </h1>
        <p className="mt-2 text-sm text-body">
          {isAuthError
            ? "You need an active installer or contractor session to access your assigned jobs."
            : "An unexpected error occurred while loading your assigned jobs."}
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          {isAuthError ? (
            <Link
              href="/login?callbackUrl=%2Finstall"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Sign In as Installer
            </Link>
          ) : (
            <button
              onClick={reset}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Try Again
            </button>
          )}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-hairline bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-slate-50"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
