"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, CheckCircle2, Mail } from "lucide-react";

export function VerifyEmailClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "error">(
    token ? "verifying" : "idle",
  );
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (res.ok) {
          setStatus("verified");
          setMessage(data.message || "Email verified successfully.");
        } else {
          setStatus("error");
          setMessage(data.message || "Invalid or expired verification link.");
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("An error occurred while verifying your email.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendMessage("");
    setResending(true);
    try {
      const res = await fetch("/api/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setResendMessage(data.message || "Verification email requested.");
    } catch {
      setResendMessage("Failed to request verification email. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md py-8 sm:py-12">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-navy text-white">
          <Check className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Verify your email
        </h1>
      </div>

      <div className="rounded-2xl border border-border-hairline bg-surface p-6 sm:p-8 space-y-5">
        {status === "verifying" && (
          <p className="text-center text-sm text-body">Verifying your email address…</p>
        )}

        {status === "verified" && (
          <div role="status" className="space-y-4 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-success-bg text-pass-green">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-pass-green">{message}</p>
            <Link
              href="/login?verified=success"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Sign in to Dashboard
            </Link>
          </div>
        )}

        {status === "error" && (
          <div role="alert" className="rounded-xl border border-danger-border bg-danger-bg p-3 text-xs font-semibold text-rework-rose">
            {message}
          </div>
        )}

        {status !== "verified" && (
          <form onSubmit={handleResend} className="space-y-4">
            <p className="text-xs text-body">
              Need a new verification link? Enter your email address below.
            </p>
            {resendMessage && (
              <div role="status" className="rounded-xl border border-success-border bg-success-bg p-3 text-xs font-semibold text-pass-green">
                {resendMessage}
              </div>
            )}
            <div>
              <label htmlFor="verify-email" className="block text-xs font-bold uppercase tracking-wider text-body mb-1.5">
                Email address
              </label>
              <input
                id="verify-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full min-h-11 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-brand-navy focus:ring-2 focus:ring-focus-ring/20 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={resending}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>{resending ? "Sending…" : "Resend verification email"}</span>
            </button>
          </form>
        )}

        <div className="text-center text-xs text-body">
          <Link href="/login" className="font-bold text-brand-navy hover:underline">
            &larr; Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
