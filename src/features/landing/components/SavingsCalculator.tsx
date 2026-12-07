"use client";

import { useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";

const DEFAULT_INSTALLS_PER_MONTH = 75;
const DEFAULT_CURRENT_RATE_PCT = 16;
const DEFAULT_COST_PER_CALLBACK_USD = 280;
const ILLUSTRATIVE_REDUCTION_RATIO = 0.75;

const usdFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const intFmt = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

function clampInt(raw: string, min: number, max: number): number {
  if (raw.trim() === "") return min;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function SavingsCalculator() {
  const [installsPerMonth, setInstallsPerMonth] = useState(DEFAULT_INSTALLS_PER_MONTH);
  const [currentRatePct, setCurrentRatePct] = useState(DEFAULT_CURRENT_RATE_PCT);
  const [costPerCallback, setCostPerCallback] = useState(DEFAULT_COST_PER_CALLBACK_USD);

  const annualInstalls = installsPerMonth * 12;
  const currentAnnualCallbacks = Math.round((annualInstalls * currentRatePct) / 100);
  const currentAnnualCost = currentAnnualCallbacks * costPerCallback;
  const projectedPrevented = Math.round(
    currentAnnualCallbacks * ILLUSTRATIVE_REDUCTION_RATIO
  );
  const estimatedMarginRecovered = projectedPrevented * costPerCallback;

  const isModified =
    installsPerMonth !== DEFAULT_INSTALLS_PER_MONTH ||
    currentRatePct !== DEFAULT_CURRENT_RATE_PCT ||
    costPerCallback !== DEFAULT_COST_PER_CALLBACK_USD;

  const handleReset = () => {
    setInstallsPerMonth(DEFAULT_INSTALLS_PER_MONTH);
    setCurrentRatePct(DEFAULT_CURRENT_RATE_PCT);
    setCostPerCallback(DEFAULT_COST_PER_CALLBACK_USD);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border-hairline bg-surface-subtle transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm motion-reduce:transition-none motion-reduce:transform-none">
      <div className="grid lg:grid-cols-12">
        {/* Left: Input ledger (col-span-7) */}
        <div className="p-6 sm:p-8 lg:col-span-7 lg:border-r lg:border-border-hairline">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-lg">
              <h2 className="font-heading text-[30px] leading-[38px] font-semibold tracking-tight text-ink">
                Estimate avoided callback costs
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-body">
                <strong className="font-semibold text-ink">Illustrative assumptions:</strong>{" "}
                adjust your monthly volume, repeat-visit rate, and dispatch cost below. Projections assume a 75% illustrative reduction in avoidable repeat truck rolls once the verification gate is enforced.
              </p>
            </div>

            <button
              type="button"
              onClick={handleReset}
              disabled={!isModified}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border-hairline bg-surface px-3.5 text-xs font-semibold text-ink transition-[transform,background-color,border-color,opacity] duration-150 ease-out enabled:hover:-translate-y-0.5 enabled:hover:border-slate-300 hover:bg-slate-100 enabled:active:translate-y-0 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset defaults
            </button>
          </div>

          <div className="mt-7 grid gap-5 sm:grid-cols-3">
            <div>
              <label
                htmlFor="calc-monthly-installs"
                className="block text-sm font-semibold text-ink"
              >
                Monthly Installations
              </label>
              <span className="mt-0.5 block text-xs text-muted">
                Jobs / month
              </span>
              <input
                id="calc-monthly-installs"
                type="number"
                min={1}
                max={5000}
                step={5}
                value={installsPerMonth}
                onChange={(e) => setInstallsPerMonth(clampInt(e.target.value, 0, 5000))}
                className="mt-2 min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3.5 py-2 font-mono text-sm font-semibold text-ink tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1"
              />
            </div>

            <div>
              <label
                htmlFor="calc-repeat-rate"
                className="block text-sm font-semibold text-ink"
              >
                Current Repeat-Visit Rate
              </label>
              <span className="mt-0.5 block text-xs text-muted">
                Percentage (%)
              </span>
              <input
                id="calc-repeat-rate"
                type="number"
                min={0}
                max={100}
                step={1}
                value={currentRatePct}
                onChange={(e) => setCurrentRatePct(clampInt(e.target.value, 0, 100))}
                className="mt-2 min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3.5 py-2 font-mono text-sm font-semibold text-ink tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1"
              />
            </div>

            <div>
              <label
                htmlFor="calc-truck-roll-cost"
                className="block text-sm font-semibold text-ink"
              >
                Cost per Repeat Roll
              </label>
              <span className="mt-0.5 block text-xs text-muted">
                USD ($ baseline: $280)
              </span>
              <input
                id="calc-truck-roll-cost"
                type="number"
                min={0}
                max={5000}
                step={10}
                value={costPerCallback}
                onChange={(e) => setCostPerCallback(clampInt(e.target.value, 0, 5000))}
                className="mt-2 min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3.5 py-2 font-mono text-sm font-semibold text-ink tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4 text-xs text-body tabular-nums">
            <span>
              Annual volume:{" "}
              <strong className="font-semibold text-ink">
                {intFmt.format(annualInstalls)} jobs / yr
              </strong>
            </span>
            <span>
              Baseline repeat visits:{" "}
              <strong className="font-semibold text-ink">
                {intFmt.format(currentAnnualCallbacks)} callbacks / yr
              </strong>
            </span>
          </div>
        </div>

        {/* Right: Financial readout table (col-span-5, #ffffff) */}
        <div className="flex flex-col justify-between border-t border-border-hairline bg-surface p-6 sm:p-8 lg:col-span-5 lg:border-t-0">
          <div className="divide-y divide-border-hairline">
            <div className="flex items-baseline justify-between gap-4 pb-4">
              <span className="text-sm text-body">
                Current Annual Callback Cost
              </span>
              <span className="font-mono text-base font-bold text-ink tabular-nums">
                {usdFmt.format(currentAnnualCost)}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-4 py-4">
              <span className="text-sm text-body">
                Projected Callbacks Prevented{" "}
                <span className="block text-xs text-muted">
                  (75% illustrative reduction assumption)
                </span>
              </span>
              <span className="font-mono text-base font-bold text-ink tabular-nums">
                {intFmt.format(projectedPrevented)} visits
              </span>
            </div>

            <div className="pt-5">
              <p className="text-xs font-semibold text-muted">
                Estimated Annual Margin Recovered (illustrative)
              </p>
              <p className="mt-1.5 font-heading text-[40px] leading-[48px] font-bold tracking-tight text-pass-green tabular-nums">
                {usdFmt.format(estimatedMarginRecovered)}
              </p>
            </div>
          </div>

          <div className="mt-7 border-t border-border-hairline pt-5">
            <Link
              href="/login?callbackUrl=%2Fops"
              className="ff-gate-btn inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-5 text-sm font-semibold text-white transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:bg-slate-800 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Try the live demo
            </Link>
            <p className="mt-2.5 text-xs leading-relaxed text-muted">
              Illustrative estimate based on user-supplied inputs; actual savings depend on crew compliance and local dispatch costs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
