"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [step] = useState<"request" | "reset">(token ? "reset" : "request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validatePassword = (value: string): string[] => {
    const errors: string[] = [];
    if (value.length < 10) errors.push("at least 10 characters");
    if (!/[A-Z]/.test(value)) errors.push("one uppercase letter");
    if (!/[a-z]/.test(value)) errors.push("one lowercase letter");
    if (!/[0-9]/.test(value)) errors.push("one number");
    if (!/[^A-Za-z0-9]/.test(value)) errors.push("one special character");
    return errors;
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError("Please enter a valid email address");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.message || "Failed to process request");
        return;
      }

      setFormSuccess(data.message);
    } catch {
      setFormError("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    if (!token) {
      setFormError("Invalid reset link");
      return;
    }

    const passwordErrors = validatePassword(password);
    if (passwordErrors.length > 0) {
      setFieldErrors({ password: `Password must contain ${passwordErrors.join(", ")}` });
      return;
    }

    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: "Passwords do not match" });
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/password-reset", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.message || "Failed to reset password");
        return;
      }

      router.push("/login?reset=success");
    } catch {
      setFormError("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-md py-6 sm:py-12">
      <div className="relative text-center mb-8">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-navy text-white">
          <Check className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {step === "request" ? (
            <>Reset your <span className="text-brand-navy">password</span></>
          ) : (
            <>Set new <span className="text-brand-navy">password</span></>
          )}
        </h1>
        <p className="mt-1.5 text-xs text-body max-w-xs mx-auto font-medium">
          {step === "request"
            ? "Enter your email address and we will send you a secure recovery link"
            : "Your new password must be at least 10 characters"}
        </p>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-border-hairline bg-surface p-6 sm:p-8">
        {isLoading && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-slate-100 overflow-hidden">
            <div className="h-full bg-brand-navy w-full" />
          </div>
        )}

        {formError && (
          <div role="alert" className="mb-4 rounded-xl border border-danger-border bg-danger-bg p-3 text-xs font-semibold text-rework-rose">
            {formError}
          </div>
        )}

        {formSuccess && (
          <div role="status" className="mb-4 rounded-xl border border-success-border bg-success-bg p-3 text-xs font-semibold text-pass-green">
            {formSuccess}
          </div>
        )}

        {step === "request" ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-body mb-1.5">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-11 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-brand-navy focus:ring-2 focus:ring-focus-ring/20 focus:outline-none transition-[border-color,box-shadow]"
                placeholder="you@company.com"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-11 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.985] transition-[background-color,transform] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Sending reset link...</span>
                </span>
              ) : (
                "Send reset link"
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <input type="hidden" name="token" value={token || ""} />

            <div>
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-body mb-1.5">
                New password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={(e) => {
                  const errors = validatePassword(e.target.value);
                  if (errors.length > 0) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      [e.target.name]: `Must contain ${errors.join(", ")}`,
                    }));
                  } else {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next[e.target.name];
                      return next;
                    });
                  }
                }}
                className={`w-full min-h-11 rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none transition-[border-color,box-shadow] ${
                  fieldErrors.password
                    ? "border-rework-rose focus:border-rework-rose focus:ring-2 focus:ring-rework-rose/20"
                    : "border-border-hairline focus:border-brand-navy focus:ring-2 focus:ring-focus-ring/20"
                }`}
                placeholder="••••••••"
              />
              {fieldErrors.password && <p className="mt-1 text-xs font-medium text-rework-rose">{fieldErrors.password}</p>}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-bold uppercase tracking-wider text-body mb-1.5">
                Confirm new password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={(e) => {
                  if (e.target.value && e.target.value !== password) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      [e.target.name]: "Passwords do not match",
                    }));
                  } else {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next[e.target.name];
                      return next;
                    });
                  }
                }}
                className={`w-full min-h-11 rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none transition-[border-color,box-shadow] ${
                  fieldErrors.confirmPassword
                    ? "border-rework-rose focus:border-rework-rose focus:ring-2 focus:ring-rework-rose/20"
                    : "border-border-hairline focus:border-brand-navy focus:ring-2 focus:ring-focus-ring/20"
                }`}
                placeholder="••••••••"
              />
              {fieldErrors.confirmPassword && <p className="mt-1 text-xs font-medium text-rework-rose">{fieldErrors.confirmPassword}</p>}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-11 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.985] transition-[background-color,transform] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Resetting password...</span>
                </span>
              ) : (
                "Reset password"
              )}
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-xs text-body">
          <Link href="/login" className="font-bold text-brand-navy hover:underline">
            &larr; Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
