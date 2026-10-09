"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [step, setStep] = useState<"request" | "reset">(token ? "reset" : "request");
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
    } catch (err) {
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
    } catch (err) {
      setFormError("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 font-semibold text-slate-900">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-600 text-lg font-bold text-white">F</span>
            FirstFix
          </Link>
          <h1 className="mt-6 text-2xl font-bold text-slate-900">
            {step === "request" ? "Reset your password" : "Set new password"}
          </h1>
          <p className="mt-2 text-slate-600">
            {step === "request"
              ? "Enter your email and we'll send you a reset link"
              : "Your new password must be different from previous ones"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {formError && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {formError}
            </div>
          )}

          {formSuccess && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              {formSuccess}
            </div>
          )}

          {step === "request" ? (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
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
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  placeholder="you@company.com"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? "Sending..." : "Send reset link"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <input type="hidden" name="token" value={token || ""} />

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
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
                  className={`w-full rounded-md border px-3 py-2 text-sm ${
                    fieldErrors.password ? "border-red-300 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100"
                  }`}
                  placeholder="••••••••"
                />
                {fieldErrors.password && <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700 mb-1">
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
                  className={`w-full rounded-md border px-3 py-2 text-sm ${
                    fieldErrors.confirmPassword ? "border-red-300 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100"
                  }`}
                  placeholder="••••••••"
                />
                {fieldErrors.confirmPassword && <p className="mt-1 text-sm text-red-600">{fieldErrors.confirmPassword}</p>}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? "Resetting..." : "Reset password"}
              </button>
            </form>
          )}

          <div className="mt-6 text-center text-sm text-slate-600">
            <Link href="/login" className="text-emerald-600 font-medium hover:underline">
              ← Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}