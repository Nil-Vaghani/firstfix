"use client";

import { useState } from "react";

const usdFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const intFmt = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

export function SavingsCalculator() {
  const [installsPerMonth, setInstallsPerMonth] = useState(75);
  const [currentRevisitRate, setCurrentRevisitRate] = useState(16);
  const [costPerRevisit, setCostPerRevisit] = useState(280);
  const [targetRevisitRate, setTargetRevisitRate] = useState(3);

  const baselineRevisitsPerMonth = Math.round((installsPerMonth * currentRevisitRate) / 100);
  const firstfixRevisitsPerMonth = Math.round((installsPerMonth * targetRevisitRate) / 100);
  const avoidedPerMonth = Math.max(0, baselineRevisitsPerMonth - firstfixRevisitsPerMonth);

  const annualAvoidedVisits = avoidedPerMonth * 12;
  const annualSavings = annualAvoidedVisits * costPerRevisit;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
      <div className="space-y-5">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label htmlFor="installs-range" className="text-sm font-semibold text-ink">
              Monthly installation volume
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-ink">
              {installsPerMonth} jobs / month
            </span>
          </div>
          <input
            id="installs-range"
            type="range"
            min="10"
            max="350"
            step="5"
            value={installsPerMonth}
            onChange={(e) => setInstallsPerMonth(parseInt(e.target.value, 10))}
            className="min-h-11 w-full accent-brand-navy cursor-pointer"
          />
          <div className="flex justify-between font-mono text-[13px] tabular-nums text-body">
            <span>10 jobs</span>
            <span>150 jobs</span>
            <span>350 jobs</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="calc-current-rate" className="block text-sm font-semibold text-ink">
              Current callback rate (%)
            </label>
            <span className="block text-[13px] text-body">Assumption</span>
            <input
              id="calc-current-rate"
              type="number"
              min={0}
              max={100}
              step={1}
              value={currentRevisitRate}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCurrentRevisitRate(Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0);
              }}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 font-mono text-sm font-semibold tabular-nums text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            />
          </div>

          <div>
            <label htmlFor="calc-target-rate" className="block text-sm font-semibold text-ink">
              Target callback rate (%)
            </label>
            <span className="block text-[13px] text-body">Assumption</span>
            <input
              id="calc-target-rate"
              type="number"
              min={0}
              max={100}
              step={1}
              value={targetRevisitRate}
              onChange={(e) => {
                const v = Number(e.target.value);
                setTargetRevisitRate(Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0);
              }}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 font-mono text-sm font-semibold tabular-nums text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            />
          </div>

          <div>
            <label htmlFor="calc-visit-cost" className="block text-sm font-semibold text-ink">
              Cost per return visit ($)
            </label>
            <span className="block text-[13px] text-body">Assumption</span>
            <input
              id="calc-visit-cost"
              type="number"
              min={0}
              max={5000}
              step={10}
              value={costPerRevisit}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCostPerRevisit(Number.isFinite(v) ? Math.max(0, v) : 0);
              }}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 font-mono text-sm font-semibold tabular-nums text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            />
          </div>
        </div>

        <div className="divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface-subtle text-sm">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-body">Baseline return visits</span>
            <span className="font-mono font-semibold tabular-nums text-ink">
              {intFmt.format(baselineRevisitsPerMonth * 12)} / year
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-body">Target return visits with gate</span>
            <span className="font-mono font-semibold tabular-nums text-ink">
              {intFmt.format(firstfixRevisitsPerMonth * 12)} / year
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border-hairline bg-surface-subtle p-6 space-y-3">
        <div className="text-sm font-semibold text-body">
          Illustrative estimate · Annual avoided callback cost
        </div>
        <div className="text-4xl sm:text-5xl font-heading font-bold tracking-tight tabular-nums text-ink">
          {usdFmt.format(annualSavings)}
        </div>
        <p className="text-sm text-body leading-relaxed">
          <strong className="font-semibold tabular-nums text-ink">
            {intFmt.format(annualAvoidedVisits)} repeat return trips
          </strong>{" "}
          avoided per year based on your editable assumptions.
        </p>
        <p className="text-[13px] text-body">
          Illustrative estimate only. Actual savings depend on crew compliance and local dispatch costs.
        </p>
      </div>
    </div>
  );
}
