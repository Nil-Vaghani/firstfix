"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function ResetPasswordPage() {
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
      {/* Ambient background glow */}
      <div className="ambient-glow -top-12 -left-12 h-64 w-64 bg-emerald-400/15" />
      <div className="ambient-glow -bottom-12 -right-12 h-64 w-64 bg-teal-400/15" />

      <div className="relative text-center mb-8">
        <div className="mx-auto mb-3 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-xl shadow-emerald-500/25 ring-4 ring-emerald-50 transition-transform duration-300 hover:scale-105">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
          </svg>
        </div>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
          {step === "request" ? (
            <>Reset your <span className="gradient-accent">password</span></>
          ) : (
            <>Set new <span className="gradient-accent">password</span></>
          )}
        </h1>
        <p className="mt-1.5 text-xs text-slate-500 max-w-xs mx-auto font-medium">
          {step === "request"
            ? "Enter your email address and we will send you a secure recovery link"
            : "Your new password must be at least 10 characters"}
        </p>
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 backdrop-blur-xl p-6 sm:p-8 shadow-[0_1px_0_0_rgba(255,255,255,0.9)_inset,0_12px_36px_-6px_rgba(15,23,42,0.08)]">
        {/* Animated loading progress line */}
        {isLoading && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-slate-100 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 animate-[pulseGlow_1.5s_infinite] w-full" />
          </div>
        )}

        {formError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {formError}
          </div>
        )}

        {formSuccess && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            {formSuccess}
          </div>
        )}

        {step === "request" ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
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
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none transition-all shadow-2xs"
                placeholder="you@company.com"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.985] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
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
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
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
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all shadow-2xs ${
                  fieldErrors.password
                    ? "border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                    : "border-slate-300/90 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                }`}
                placeholder="••••••••"
              />
              {fieldErrors.password && <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.password}</p>}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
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
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all shadow-2xs ${
                  fieldErrors.confirmPassword
                    ? "border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                    : "border-slate-300/90 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                }`}
                placeholder="••••••••"
              />
              {fieldErrors.confirmPassword && <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.confirmPassword}</p>}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.985] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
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

        <div className="mt-6 text-center text-xs text-slate-500">
          <Link href="/login" className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline">
            &larr; Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
