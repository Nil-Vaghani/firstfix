"use client";

import { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { signIn } from "next-auth/react";
import { resolveCallbackUrl } from "@/lib/safe-redirect";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallbackUrl = searchParams.get("callbackUrl");
  const callbackUrl = resolveCallbackUrl(rawCallbackUrl, "/ops");
  const error = searchParams.get("error");
  const registered = searchParams.get("registered");
  const reason = searchParams.get("reason");
  const reset = searchParams.get("reset");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [formError, setFormError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<string | null>(null);
  const [loadingDemoRole, setLoadingDemoRole] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Prefetch authenticated destinations immediately on page load
  useEffect(() => {
    router.prefetch("/ops");
    router.prefetch("/install");
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setLoadingStatus("Verifying credentials…");
    setFormError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        rememberMe,
        redirect: false,
      });

      if (result?.error) {
        setFormError("Invalid email or password");
        setIsLoading(false);
        setLoadingStatus(null);
      } else {
        setLoadingStatus("Opening dashboard…");
        startTransition(() => {
          router.refresh();
          router.push(callbackUrl);
        });
        // Fast fallback in case client-side transition stalls
        setTimeout(() => {
          window.location.href = callbackUrl;
        }, 500);
      }
    } catch {
      setFormError("An error occurred. Please try again.");
      setIsLoading(false);
      setLoadingStatus(null);
    }
  };

  const handleQuickLogin = async (demoEmail: string, roleName: string) => {
    setIsLoading(true);
    setLoadingDemoRole(roleName);
    setLoadingStatus("Authenticating demo session…");
    setFormError("");

    // Fill form fields immediately for user context
    setEmail(demoEmail);
    setPassword("DemoPass123!");

    try {
      let result = await signIn("credentials", {
        email: demoEmail,
        password: "DemoPass123!",
        rememberMe: true,
        redirect: false,
      });

      // Cold-start auto-retry (gives Neon serverless compute and auto-seeding a moment)
      if (result?.error) {
        setLoadingStatus("Initializing demo session…");
        await new Promise((r) => setTimeout(r, 1200));
        result = await signIn("credentials", {
          email: demoEmail,
          password: "DemoPass123!",
          rememberMe: true,
          redirect: false,
        });
      }

      if (result?.error) {
        setFormError("Demo authentication failed. Please try manual sign-in.");
        setIsLoading(false);
        setLoadingDemoRole(null);
        setLoadingStatus(null);
      } else {
        const target = demoEmail.includes("installer") ? "/install" : callbackUrl;
        setLoadingStatus("Launching workspace…");
        startTransition(() => {
          router.refresh();
          router.push(target);
        });
        setTimeout(() => {
          window.location.href = target;
        }, 500);
      }
    } catch {
      setFormError("An error occurred during demo sign-in.");
      setIsLoading(false);
      setLoadingDemoRole(null);
      setLoadingStatus(null);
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
          Sign in to <span className="gradient-accent">FirstFix</span>
        </h1>
        <p className="mt-1.5 text-xs text-slate-500 max-w-xs mx-auto font-medium">
          Global Quality Verification SaaS for Clean-Energy Heating Rollouts
        </p>
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 backdrop-blur-xl p-6 sm:p-8 shadow-[0_1px_0_0_rgba(255,255,255,0.9)_inset,0_12px_36px_-6px_rgba(15,23,42,0.08)]">
        {/* Animated loading progress line */}
        {isLoading && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-slate-100 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 animate-[pulseGlow_1.5s_infinite] w-full" />
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {error === "CredentialsSignin" ? "Invalid email or password" : "An error occurred during sign in"}
          </div>
        )}

        {registered === "success" && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            Organization created successfully! Sign in below with your credentials.
          </div>
        )}

        {reason === "insufficient_permissions" && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
            Your account does not have permission to access that page. Please sign in with an account that has the required role (e.g. Operations Manager).
          </div>
        )}

        {reset === "success" && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            Password has been reset. Please sign in with your new password.
          </div>
        )}

        {formError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                Password
              </label>
              <Link href="/reset-password" className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none transition-all shadow-2xs"
              placeholder="••••••••"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-xs font-medium text-slate-600">Remember me for 30 days</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.985] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          >
            {isLoading && !loadingDemoRole ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                {loadingStatus || "Signing in…"}
              </span>
            ) : (
              "Sign in to Dashboard"
            )}
          </button>
        </form>

        {/* 1-Click Demo accounts */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1-Click Instant Demo
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Instant Access
            </span>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => handleQuickLogin("ops@demo.firstfix.app", "ops")}
              className="group w-full flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 text-left transition-all duration-200 hover:border-emerald-300 hover:bg-slate-100/90 hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-900/5 active:scale-[0.99] active:translate-y-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-slate-900 text-xs font-bold text-white shadow-2xs group-hover:scale-105 transition-transform">
                  OP
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900">Operations Manager (Kara Fischer)</div>
                  <div className="text-[11px] text-slate-500">First-time-fix rate, scorecards &amp; review</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                {loadingDemoRole === "ops" ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 animate-spin rounded-full border border-emerald-600 border-t-transparent" />
                    Launching…
                  </span>
                ) : (
                  <>
                    Enter <ArrowRight className="h-3.5 w-3.5 inline ml-0.5 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </span>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => handleQuickLogin("installer@demo.firstfix.app", "installer")}
              className="group w-full flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 text-left transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50/80 hover:-translate-y-0.5 hover:shadow-md hover:shadow-emerald-500/10 active:scale-[0.99] active:translate-y-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-xs font-bold text-white shadow-2xs group-hover:scale-105 transition-transform">
                  IN
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900">Field Installer (Marcus Weber)</div>
                  <div className="text-[11px] text-slate-500">Mobile verification checklist &amp; readings</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                {loadingDemoRole === "installer" ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 animate-spin rounded-full border border-emerald-600 border-t-transparent" />
                    Launching…
                  </span>
                ) : (
                  <>
                    Enter <ArrowRight className="h-3.5 w-3.5 inline ml-0.5 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </span>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => handleQuickLogin("admin@demo.firstfix.app", "admin")}
              className="group w-full flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 text-left transition-all duration-200 hover:border-teal-300 hover:bg-teal-50/40 hover:-translate-y-0.5 hover:shadow-md hover:shadow-teal-900/5 active:scale-[0.99] active:translate-y-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-teal-800 text-xs font-bold text-white shadow-2xs group-hover:scale-105 transition-transform">
                  AD
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900">Organization Admin (Alex Becker)</div>
                  <div className="text-[11px] text-slate-500">Tenant settings &amp; partner network</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-800">
                {loadingDemoRole === "admin" ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 animate-spin rounded-full border border-teal-600 border-t-transparent" />
                    Launching…
                  </span>
                ) : (
                  <>
                    Enter <ArrowRight className="h-3.5 w-3.5 inline ml-0.5 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </span>
            </button>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500 font-medium">
          Need an account?{" "}
          <Link href="/register" className="text-emerald-700 font-bold hover:underline">
            Create an organization
          </Link>
        </div>
      </div>
    </div>
  );
}
