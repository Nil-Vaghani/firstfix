"use client";

import { useState } from "react";
import { NumberTicker } from "@/components/ui/NumberTicker";
import { Sparkles } from "lucide-react";

export function SavingsCalculator() {
  const [installsPerMonth, setInstallsPerMonth] = useState(75);
  const [currentRevisitRate, setCurrentRevisitRate] = useState(16); // 16%

  const costPerRevisit = 280; // $280 loaded return visit cost
  const targetRevisitRate = 3; // 3% target under FirstFix verification gate

  const baselineRevisitsPerMonth = Math.round((installsPerMonth * currentRevisitRate) / 100);
  const firstfixRevisitsPerMonth = Math.round((installsPerMonth * targetRevisitRate) / 100);
  const avoidedPerMonth = Math.max(0, baselineRevisitsPerMonth - firstfixRevisitsPerMonth);

  const annualAvoidedVisits = avoidedPerMonth * 12;
  const annualSavings = annualAvoidedVisits * costPerRevisit;

  return (
    <div className="bento-frame relative overflow-hidden p-6 sm:p-8 bg-gradient-to-br from-white via-white to-slate-50/70">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Interactive ROI Calculator
          </span>
          <h3 className="mt-1 text-xl font-black tracking-tight text-slate-900">
            Calculate your avoided callback expenses
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Based on an industry-standard loaded cost of $280 per avoidable return visit.
          </p>
        </div>
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-inset ring-emerald-200">
          Live Model
        </span>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2 items-center">
        {/* Sliders on Left */}
        <div className="space-y-5">
          <div>
            <div className="flex justify-between items-baseline mb-1">
              <label htmlFor="installs-range" className="text-xs font-bold text-slate-700">
                Monthly Installation Volume:
              </label>
              <span className="font-mono text-sm font-black text-slate-900">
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
              onChange={(e) => setInstallsPerMonth(parseInt(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-0.5">
              <span>10 jobs</span>
              <span>150 jobs</span>
              <span>350+ jobs</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-baseline mb-1">
              <label htmlFor="revisit-range" className="text-xs font-bold text-slate-700">
                Current Repeat Callback Rate:
              </label>
              <span className="font-mono text-sm font-black text-rose-600">
                {currentRevisitRate}% of jobs
              </span>
            </div>
            <input
              id="revisit-range"
              type="range"
              min="6"
              max="30"
              step="1"
              value={currentRevisitRate}
              onChange={(e) => setCurrentRevisitRate(parseInt(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-0.5">
              <span>6% (Low callbacks)</span>
              <span>18% (Industry avg)</span>
              <span>30% (High churn)</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-600 space-y-1">
            <div className="flex justify-between">
              <span>Callbacks without FirstFix:</span>
              <span className="font-mono font-bold text-slate-900">{baselineRevisitsPerMonth * 12} / year</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Callbacks with FirstFix Gate:</span>
              <span className="font-mono font-bold">{firstfixRevisitsPerMonth * 12} / year</span>
            </div>
          </div>
        </div>

        {/* Results Deck on Right */}
        <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-tr from-emerald-500/10 via-white to-teal-500/10 p-6 text-center space-y-3 shadow-xs">
          <div className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            <span>Projected Net Annual Return</span>
          </div>
          <div className="text-4xl sm:text-5xl font-black tracking-tight text-emerald-700 tabular-nums">
            <NumberTicker value={annualSavings} prefix="$" decimals={0} />
          </div>
          <p className="text-xs font-medium text-slate-600 max-w-xs mx-auto">
            Eliminating <strong className="text-slate-900 font-bold"><NumberTicker value={annualAvoidedVisits} /> repeat return trips</strong> annually across your subcontracted installer network.
          </p>

          <div className="pt-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 px-3 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-inset ring-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
              Recovers +{currentRevisitRate - targetRevisitRate}% First-Time-Fix Margin
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
