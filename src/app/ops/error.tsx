"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function OpsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Ops Error]", error);
  }, [error]);

  const isAuthError =
    error.message?.includes("Insufficient permissions") ||
    error.message?.includes("Unauthorized") ||
    error.digest?.includes("FORBIDDEN");

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          {isAuthError ? "Access Denied" : "Unable to load Operations Dashboard"}
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {isAuthError
            ? "You do not have the required permissions to view the operations dashboard. Please sign in with an Operations Manager account."
            : "An unexpected error occurred while loading this view."}
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          {isAuthError ? (
            <Link
              href="/login?reason=insufficient_permissions"
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800"
            >
              Sign In with Different Account
            </Link>
          ) : (
            <button
              onClick={reset}
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800"
            >
              Try Again
            </button>
          )}
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
