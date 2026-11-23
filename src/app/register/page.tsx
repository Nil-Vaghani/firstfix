"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    name: "",
    organizationName: "",
    organizationSlug: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validateField = (name: string, value: string): string | null => {
    switch (name) {
      case "email":
        if (!value) return "Email is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Invalid email address";
        return null;
      case "password":
        if (!value) return "Password is required";
        if (value.length < 10) return "Password must be at least 10 characters";
        if (!/[A-Z]/.test(value)) return "Must contain at least one uppercase letter";
        if (!/[a-z]/.test(value)) return "Must contain at least one lowercase letter";
        if (!/[0-9]/.test(value)) return "Must contain at least one number";
        if (!/[^A-Za-z0-9]/.test(value)) return "Must contain at least one special character";
        return null;
      case "confirmPassword":
        if (!value) return "Please confirm your password";
        if (value !== formData.password) return "Passwords do not match";
        return null;
      case "name":
        if (!value) return "Name is required";
        return null;
      case "organizationName":
        if (!value) return "Organization name is required";
        return null;
      case "organizationSlug":
        if (!value) return "Organization slug is required";
        if (value.length < 2) return "Slug must be at least 2 characters";
        if (!/^[a-z0-9-]+$/.test(value)) return "Only lowercase letters, numbers, and hyphens";
        return null;
      default:
        return null;
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    const error = validateField(name, value);
    setFieldErrors((prev) => ({ ...prev, [name]: error || "" }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const errors: Record<string, string> = {};
    (Object.keys(formData) as Array<keyof typeof formData>).forEach((key) => {
      const error = validateField(key, formData[key]);
      if (error) errors[key] = error;
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.message || "Registration failed");
        return;
      }

      router.push("/login?registered=success");
      router.refresh();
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
          Create an <span className="gradient-accent">organization</span>
        </h1>
        <p className="mt-1.5 text-xs text-slate-500 max-w-xs mx-auto font-medium">
          Set up your contractor workspace and manage field quality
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Full name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={formData.name}
              onChange={handleChange}
              onBlur={(e) => {
                const error = validateField(e.target.name, e.target.value);
                setFieldErrors((prev) => ({ ...prev, [e.target.name]: error || "" }));
              }}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all shadow-2xs ${
                fieldErrors.name
                  ? "border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  : "border-slate-300/90 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
              }`}
              placeholder="Jane Doe"
            />
            {fieldErrors.name && <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.name}</p>}
          </div>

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
              value={formData.email}
              onChange={handleChange}
              onBlur={(e) => {
                const error = validateField(e.target.name, e.target.value);
                setFieldErrors((prev) => ({ ...prev, [e.target.name]: error || "" }));
              }}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all shadow-2xs ${
                fieldErrors.email
                  ? "border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  : "border-slate-300/90 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
              }`}
              placeholder="you@company.com"
            />
            {fieldErrors.email && <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              value={formData.password}
              onChange={handleChange}
              onBlur={(e) => {
                const error = validateField(e.target.name, e.target.value);
                setFieldErrors((prev) => ({ ...prev, [e.target.name]: error || "" }));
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
              Confirm password
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={formData.confirmPassword}
              onChange={handleChange}
              onBlur={(e) => {
                const error = validateField(e.target.name, e.target.value);
                setFieldErrors((prev) => ({ ...prev, [e.target.name]: error || "" }));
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

          <div className="border-t border-slate-100 pt-4 mt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">Organization Details</h3>

            <div className="space-y-4">
              <div>
                <label htmlFor="organizationName" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Organization name
                </label>
                <input
                  id="organizationName"
                  name="organizationName"
                  type="text"
                  required
                  value={formData.organizationName}
                  onChange={handleChange}
                  onBlur={(e) => {
                    const error = validateField(e.target.name, e.target.value);
                    setFieldErrors((prev) => ({ ...prev, [e.target.name]: error || "" }));
                  }}
                  className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all shadow-2xs ${
                    fieldErrors.organizationName
                      ? "border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                      : "border-slate-300/90 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                  }`}
                  placeholder="Apex Climate Systems"
                />
                {fieldErrors.organizationName && <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.organizationName}</p>}
              </div>

              <div>
                <label htmlFor="organizationSlug" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Organization slug <span className="text-slate-400 font-normal lowercase">(for URL)</span>
                </label>
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-xl border border-r-0 border-slate-300/90 bg-slate-100/80 px-3.5 py-2.5 text-xs font-mono font-medium text-slate-500">
                    firstfix.app/
                  </span>
                  <input
                    id="organizationSlug"
                    name="organizationSlug"
                    type="text"
                    required
                    value={formData.organizationSlug}
                    onChange={handleChange}
                    onBlur={(e) => {
                      const error = validateField(e.target.name, e.target.value);
                      setFieldErrors((prev) => ({ ...prev, [e.target.name]: error || "" }));
                    }}
                    className={`flex-1 rounded-r-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all shadow-2xs ${
                      fieldErrors.organizationSlug
                        ? "border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                        : "border-slate-300/90 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                    }`}
                    placeholder="apex-climate"
                  />
                </div>
                {fieldErrors.organizationSlug && <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.organizationSlug}</p>}
                <p className="mt-1 text-[11px] text-slate-400">Workspace URL: firstfix.app/{formData.organizationSlug || "slug"}</p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.985] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          >
            {isLoading ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span>Creating organization...</span>
              </span>
            ) : (
              "Create organization"
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
