"use client";

import { motion } from "motion/react";
import { fmtUsd, fmtPct } from "@/lib/domain";
import { EmptyState } from "@/components/ui/EmptyState";

const COST_PER_REVISIT_USD = 280;
export const REWORK_COST_USD = COST_PER_REVISIT_USD;
export const COST_PER_REVISIT_EUR = COST_PER_REVISIT_USD;
export const REWORK_COST_EUR = COST_PER_REVISIT_USD;
const WEAK_FTF_THRESHOLD = 0.6;

export type ChartRow = {
  name: string;
  reworkVisits: number;
  firstTimeFixRate: number;
  finished: number;
};

// Rework cost ($) by subcontractor.
// Dependency-free responsive bars (HTML/CSS, no fixed pixel widths) so
// names and values stay readable at 360px–1280px. Status is never
// color-only: every row carries explicit cost, FTF value and — when below
// target — a "Below target" text badge. An sr-only table mirrors the data
// for assistive technology.
export function ReworkChart({ rows }: { rows: ChartRow[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No subcontractor data yet"
        description="Scorecards will appear here once jobs exist for your organization."
      />
    );
  }

  const data = rows
    .map((r) => ({ ...r, cost: r.reworkVisits * COST_PER_REVISIT_USD }))
    .sort((a, b) => b.cost - a.cost);

  const max = Math.max(1, ...data.map((d) => d.cost));
  const totalReworkCost = data.reduce((acc, d) => acc + d.cost, 0);

  return (
    <div className="card-premium rounded-2xl p-5 shadow-[0_1px_3px_0_rgba(15,23,42,0.04)] sm:p-6 transition-all hover:shadow-md hover:border-slate-300">
      {/* Visual Header with Target Benchmark */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="font-bold text-slate-700">Contractor Quality Target:</span>
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono font-bold text-emerald-800 border border-emerald-200">
            ≥ 90% First-Time-Fix
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">Total Avoidable Return Cost:</span>
          <span className="font-mono font-black text-rose-600">
            {fmtUsd(totalReworkCost)}
          </span>
        </div>
      </div>

      <ul className="space-y-4">
        {data.map((d) => {
          const weak = d.firstTimeFixRate < WEAK_FTF_THRESHOLD && d.finished > 0;
          const pct = (d.cost / max) * 100;
          return (
            <li key={d.name} className="group rounded-xl p-2 -mx-2 transition-colors hover:bg-slate-50/70">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors" title={d.name}>
                  {d.name}
                </span>
                <div className="flex shrink-0 items-center gap-2 text-sm">
                  {weak && (
                    <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                      Below 60% FTF
                    </span>
                  )}
                  <span className={`font-bold tabular-nums ${d.cost === 0 ? "text-slate-400" : "text-slate-900"}`}>
                    {d.cost > 0 ? fmtUsd(d.cost) : "$0 rework"}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${weak ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-700"}`}>
                    {d.finished ? `${fmtPct(d.firstTimeFixRate)} FTF` : "No completed jobs"}
                  </span>
                </div>
              </div>
              <div
                className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100/90 ring-1 ring-slate-200/50"
                role="img"
                aria-label={`${d.name}: ${d.cost > 0 ? fmtUsd(d.cost) : "no rework"}, ${d.finished ? `${fmtPct(d.firstTimeFixRate)} first-time-fix` : "no finished jobs"}`}
              >
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  style={{ transformOrigin: "left", width: `${d.cost > 0 ? Math.max(pct, 2) : 100}%`, opacity: d.cost === 0 ? 0.35 : 1 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className={`h-full rounded-full ${d.cost === 0 ? "bg-slate-300" : weak ? "bg-gradient-to-r from-rose-500 to-amber-500" : "bg-gradient-to-r from-emerald-500 to-teal-500"}`}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Textual equivalent for assistive technology */}
      <table className="sr-only">
        <caption>Rework cost by subcontractor</caption>
        <thead>
          <tr>
            <th scope="col">Subcontractor</th>
            <th scope="col">Rework cost</th>
            <th scope="col">First-time-fix rate</th>
            <th scope="col">Repeat visits</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.name}>
              <td>{d.name}</td>
              <td>{fmtUsd(d.cost)}</td>
              <td>{d.finished ? fmtPct(d.firstTimeFixRate) : "—"}</td>
              <td>{d.reworkVisits}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-4 text-xs font-medium text-slate-500 border-t border-slate-100 pt-3">
        Bar = estimated rework cost ($280 / return visit). Badge marks first-time-fix below 60%.
      </p>
    </div>
  );
}
