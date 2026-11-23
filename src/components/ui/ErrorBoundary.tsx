"use client";

import React, { ReactNode } from "react";
import { errorCopyForPath } from "@/lib/error-copy";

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
    // Log to error tracking service in production
    console.error("ErrorBoundary caught:", error, errorInfo);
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
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
          <div className="w-full max-w-md rounded-lg border border-red-200 bg-red-50 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-red-900">{copy.title}</h2>
            <p className="mt-2 text-sm text-red-700">
              {this.state.error?.message || copy.fallbackMessage}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => window.location.reload()}
                className="flex-1 rounded bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700"
              >
                {copy.reload}
              </button>
              <button
                onClick={() => window.history.back()}
                className="flex-1 rounded bg-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-400"
              >
                {copy.back}
              </button>
            </div>
            {process.env.NODE_ENV === "development" && (
              <details className="mt-4 text-xs text-red-600">
                <summary className="cursor-pointer font-mono">{copy.details}</summary>
                <pre className="mt-2 overflow-auto rounded bg-red-100 p-2 text-xs">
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
