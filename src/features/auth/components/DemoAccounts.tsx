"use client";

import { ArrowRight } from "lucide-react";

interface DemoAccountsProps {
  isLoading: boolean;
  loadingDemoRole: string | null;
  onQuickLogin: (role: "ops" | "installer" | "admin") => void;
}

export function DemoAccounts({
  isLoading,
  loadingDemoRole,
  onQuickLogin,
}: DemoAccountsProps) {
  return (
    <div className="mt-6 border-t border-border-hairline pt-5">
      <div className="mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-body">
          Demo accounts
        </span>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onQuickLogin("ops")}
          className="group w-full flex items-center justify-between rounded-xl border border-border-hairline bg-surface-subtle p-3 text-left transition-[border-color,background-color] duration-150 hover:border-slate-400 hover:bg-slate-100 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
        >
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-navy text-xs font-bold text-white">
              OP
            </span>
            <div>
              <div className="text-xs font-bold text-ink">Operations Manager (Kara Fischer)</div>
              <div className="text-xs text-body">First-time-fix rate, scorecards &amp; review</div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy">
            {loadingDemoRole === "ops" ? (
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 animate-spin rounded-full border border-brand-navy border-t-transparent" />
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
          onClick={() => onQuickLogin("installer")}
          className="group w-full flex items-center justify-between rounded-xl border border-border-hairline bg-surface-subtle p-3 text-left transition-[border-color,background-color] duration-150 hover:border-slate-400 hover:bg-slate-100 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
        >
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-navy text-xs font-bold text-white">
              IN
            </span>
            <div>
              <div className="text-xs font-bold text-ink">Field Installer (Marcus Weber)</div>
              <div className="text-xs text-body">Mobile verification checklist &amp; readings</div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy">
            {loadingDemoRole === "installer" ? (
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 animate-spin rounded-full border border-brand-navy border-t-transparent" />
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
          onClick={() => onQuickLogin("admin")}
          className="group w-full flex items-center justify-between rounded-xl border border-border-hairline bg-surface-subtle p-3 text-left transition-[border-color,background-color] duration-150 hover:border-slate-400 hover:bg-slate-100 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
        >
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-navy text-xs font-bold text-white">
              AD
            </span>
            <div>
              <div className="text-xs font-bold text-ink">Organization Admin (Alex Becker)</div>
              <div className="text-xs text-body">Tenant settings &amp; partner network</div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy">
            {loadingDemoRole === "admin" ? (
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 animate-spin rounded-full border border-brand-navy border-t-transparent" />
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
  );
}
