"use client";

import React, { ReactNode } from "react";
import { errorCopyForPath } from "@/lib/error-copy";
import { reportError } from "@/lib/monitoring";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error Boundary component that catches React component errors.
 * Prevents entire app from crashing when a component errors.
 * Shows a user-friendly error message with a reload button.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Never trap Next.js router control-flow exceptions (redirect, notFound)
    if (
      (error as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT") ||
      (error as { digest?: string })?.digest?.startsWith("NEXT_HTTP_ERROR_FALLBACK") ||
      error.message === "NEXT_REDIRECT"
    ) {
      throw error;
    }
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    if (
      (error as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT") ||
      (error as { digest?: string })?.digest?.startsWith("NEXT_HTTP_ERROR_FALLBACK") ||
      error.message === "NEXT_REDIRECT"
    ) {
      return;
    }
    // Report to monitoring hook (structured logging + optional tracking endpoint)
    reportError(error, { boundary: "ErrorBoundary", componentStack: errorInfo.componentStack });
  }

  render() {
    if (this.state.hasError) {
      // Route-aware copy: German inside /install, English everywhere else
      // (including /ops). Read at render time — client-only, no hooks, so
      // static prerendering is unaffected (errors only render client-side).
      const copy = errorCopyForPath(
        typeof window !== "undefined" ? window.location.pathname : "/",
      );
      return (
        <div className="flex min-h-dvh items-center justify-center bg-surface-subtle p-4">
          <div className="w-full max-w-md rounded-xl border border-danger-border bg-danger-bg p-6">
            <h2 className="text-lg font-bold text-ink">{copy.title}</h2>
            <p className="mt-2 text-sm text-rework-rose">
              {process.env.NODE_ENV === "development" && this.state.error?.message
                ? this.state.error.message
                : copy.fallbackMessage}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => window.location.reload()}
                className="min-h-11 flex-1 rounded-xl bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {copy.reload}
              </button>
              <button
                onClick={() => window.history.back()}
                className="min-h-11 flex-1 rounded-xl border border-border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50"
              >
                {copy.back}
              </button>
            </div>
            {process.env.NODE_ENV === "development" && (
              <details className="mt-4 text-xs text-rework-rose">
                <summary className="cursor-pointer font-mono">{copy.details}</summary>
                <pre className="mt-2 overflow-auto rounded-lg border border-danger-border bg-surface p-2 text-xs text-ink">
                  {this.state.error?.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
