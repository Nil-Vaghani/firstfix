"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/monitoring";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: "global", digest: error.digest });
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-dvh flex items-center justify-center bg-slate-50 text-slate-900 p-4 font-sans">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-4"
        >
          <h1 className="text-lg font-bold text-slate-900">Application Error</h1>
          <p className="text-sm text-slate-600">
            {process.env.NODE_ENV === "development" && error.message
              ? error.message
              : "An unexpected application error occurred. Please try again."}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
