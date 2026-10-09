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

      router.push("/");
      router.refresh();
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
          <h1 className="mt-6 text-2xl font-bold text-slate-900">Create your account</h1>
          <p className="mt-2 text-slate-600">Set up your organization and start managing quality</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {formError && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
                value={formData.email}
                onChange={handleChange}
                onBlur={(e) => {
                  const error = validateField(e.target.name, e.target.value);
                  setFieldErrors((prev) => ({ ...prev, [e.target.name]: error || "" }));
                }}
                className={`w-full rounded-md border px-3 py-2 text-sm ${fieldErrors.email ? "border-red-300 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100"}`}
                placeholder="you@company.com"
              />
              {fieldErrors.email && <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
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
                className={`w-full rounded-md border px-3 py-2 text-sm ${fieldErrors.password ? "border-red-300 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100"}`}
                placeholder="••••••••"
              />
              {fieldErrors.password && <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700 mb-1">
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
                className={`w-full rounded-md border px-3 py-2 text-sm ${fieldErrors.confirmPassword ? "border-red-300 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100"}`}
                placeholder="••••••••"
              />
              {fieldErrors.confirmPassword && <p className="mt-1 text-sm text-red-600">{fieldErrors.confirmPassword}</p>}
            </div>

            <div className="border-t border-slate-200 pt-4 mt-2">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Organization</h3>

              <div>
                <label htmlFor="organizationName" className="block text-sm font-medium text-slate-700 mb-1">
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
                  className={`w-full rounded-md border px-3 py-2 text-sm ${fieldErrors.organizationName ? "border-red-300 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100"}`}
                  placeholder="Acme Heating GmbH"
                />
                {fieldErrors.organizationName && <p className="mt-1 text-sm text-red-600">{fieldErrors.organizationName}</p>}
              </div>

              <div>
                <label htmlFor="organizationSlug" className="block text-sm font-medium text-slate-700 mb-1">
                  Organization slug <span className="text-slate-400">(for URL)</span>
                </label>
                <div className="flex gap-2">
                  <span className="flex items-center px-3 py-2 text-sm text-slate-500 bg-slate-100 rounded-l-md border border-slate-300 border-r-0">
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
                    className={`flex-1 rounded-r-md border px-3 py-2 text-sm ${fieldErrors.organizationSlug ? "border-red-300 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100"}`}
                    placeholder="acme-heating"
                  />
                </div>
                {fieldErrors.organizationSlug && <p className="mt-1 text-sm text-red-600">{fieldErrors.organizationSlug}</p>}
                <p className="mt-1 text-xs text-slate-500">Your organization URL: firstfix.app/acme-heating</p>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link href="/login" className="text-emerald-600 font-medium hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}