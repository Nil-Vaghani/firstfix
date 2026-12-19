"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Check } from "lucide-react";
import { DemoAccounts } from "@/features/auth/components/DemoAccounts";
import { brand } from "@/lib/brand";

export function LoginForm({ showDemoAccounts }: { showDemoAccounts: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallbackUrl = searchParams.get("callbackUrl");
  const error = searchParams.get("error");
  const registered = searchParams.get("registered");
  const verified = searchParams.get("verified");
  const reason = searchParams.get("reason");
  const reset = searchParams.get("reset");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [formError, setFormError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<string | null>(null);
  const [loadingDemoRole, setLoadingDemoRole] = useState<string | null>(null);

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
        const postLoginUrl = rawCallbackUrl
          ? `/api/auth/post-login?callbackUrl=${encodeURIComponent(rawCallbackUrl)}`
          : "/api/auth/post-login";
        window.location.assign(postLoginUrl);
      }
    } catch {
      setFormError("An error occurred. Please try again.");
      setIsLoading(false);
      setLoadingStatus(null);
    }
  };

  const handleQuickLogin = async (roleName: "ops" | "installer" | "admin") => {
    setIsLoading(true);
    setLoadingDemoRole(roleName);
    setLoadingStatus("Authenticating demo session…");
    setFormError("");

    try {
      let result = await signIn("credentials", {
        demoRole: roleName,
        rememberMe: true,
        redirect: false,
      });

      // Cold-start auto-retry (gives Neon serverless compute and auto-seeding a moment)
      if (result?.error) {
        setLoadingStatus("Initializing demo session…");
        await new Promise((r) => setTimeout(r, 1200));
        result = await signIn("credentials", {
          demoRole: roleName,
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
        setLoadingStatus("Launching workspace…");
        const postLoginUrl = rawCallbackUrl
          ? `/api/auth/post-login?callbackUrl=${encodeURIComponent(rawCallbackUrl)}`
          : "/api/auth/post-login";
        window.location.assign(postLoginUrl);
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
      <div className="relative text-center mb-8">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-navy text-white">
          <Check className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Sign in to <span className="text-brand-navy">{brand.name}</span>
        </h1>
        <p className="mt-1.5 text-xs text-body max-w-xs mx-auto font-medium">
          Quality verification for clean-energy heating rollouts
        </p>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-border-hairline bg-surface p-6 sm:p-8">
        {isLoading && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-slate-100 overflow-hidden">
            <div className="h-full bg-brand-navy w-full" />
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-danger-border bg-danger-bg p-3 text-xs font-semibold text-rework-rose">
            {error === "CredentialsSignin" ? "Invalid email or password" : "An error occurred during sign in"}
          </div>
        )}

        {registered === "success" && (
          <div role="status" className="mb-4 rounded-xl border border-success-border bg-success-bg p-3 text-xs font-semibold text-pass-green">
            Organization created successfully! Sign in below with your credentials.
          </div>
        )}

        {registered === "verify" && (
          <div role="status" className="mb-4 rounded-xl border border-info-border bg-info-bg p-3 text-xs font-semibold text-info-text">
            Organization created! Check your email for a verification link before signing in.{" "}
            <Link href="/verify-email" className="underline">
              Resend link
            </Link>
          </div>
        )}

        {verified === "success" && (
          <div role="status" className="mb-4 rounded-xl border border-success-border bg-success-bg p-3 text-xs font-semibold text-pass-green">
            Email verified! You can now sign in below.
          </div>
        )}

        {reason === "insufficient_permissions" && (
          <div role="alert" className="mb-4 rounded-xl border border-warning-border bg-warning-bg p-3 text-xs font-semibold text-review-amber">
            Your account does not have permission to access that page. Please sign in with an account that has the required role (e.g. Operations Manager).
          </div>
        )}

        {reset === "success" && (
          <div role="status" className="mb-4 rounded-xl border border-success-border bg-success-bg p-3 text-xs font-semibold text-pass-green">
            Password has been reset. Please sign in with your new password.
          </div>
        )}

        {formError && (
          <div role="alert" className="mb-4 rounded-xl border border-danger-border bg-danger-bg p-3 text-xs font-semibold text-rework-rose">
            {formError}
          </div>
        )}

        <form method="post" onSubmit={handleSubmit} className="space-y-4">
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

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-body">
                Password
              </label>
              <Link href="/reset-password" className="text-xs font-semibold text-brand-navy hover:underline">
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
              className="w-full min-h-11 rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-brand-navy focus:ring-2 focus:ring-focus-ring/20 focus:outline-none transition-[border-color,box-shadow]"
              placeholder="••••••••"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-navy accent-brand-navy focus:ring-focus-ring"
              />
              <span className="text-xs font-medium text-body">Remember me for 30 days</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-11 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.985] transition-[background-color,transform] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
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

        {showDemoAccounts && (
          <DemoAccounts
            isLoading={isLoading}
            loadingDemoRole={loadingDemoRole}
            onQuickLogin={handleQuickLogin}
          />
        )}

        <div className="mt-6 text-center text-xs text-body font-medium">
          Need an account?{" "}
          <Link href="/register" className="text-brand-navy font-bold hover:underline">
            Create an organization
          </Link>
        </div>
      </div>
    </div>
  );
}
