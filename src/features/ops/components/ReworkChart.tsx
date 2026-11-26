"use client";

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
// Dependency-free responsive bars (HTML/CSS) so names and values stay readable
// at 360px–1440px. Status is never color-only: every row carries explicit
// cost, FTF value, and a "Below 60% FTF" text badge when below threshold.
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
    <div className="relative overflow-hidden rounded-xl border border-border-hairline bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-body">Target:</span>
          <span className="rounded-md border border-success-border bg-success-bg px-2 py-0.5 font-mono font-semibold text-pass-green">
            ≥ 90% FTF
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-body">Total callback cost:</span>
          <span className={`font-mono font-bold tabular-nums ${totalReworkCost > 0 ? "text-rework-rose" : "text-ink"}`}>
            {fmtUsd(totalReworkCost)}
          </span>
        </div>
      </div>

      <ul className="space-y-3.5">
        {data.map((d) => {
          const weak = d.firstTimeFixRate < WEAK_FTF_THRESHOLD && d.finished > 0;
          const pct = (d.cost / max) * 100;
          return (
            <li key={d.name}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink" title={d.name}>
                  {d.name}
                </span>
                <div className="flex shrink-0 items-center gap-2 text-xs">
                  {weak && (
                    <span className="inline-flex items-center rounded-full border border-danger-border bg-danger-bg px-2 py-0.5 font-semibold text-rework-rose">
                      Below 60% FTF
                    </span>
                  )}
                  <span className={`font-semibold tabular-nums ${d.cost === 0 ? "text-body" : "text-ink"}`}>
                    {d.cost > 0 ? fmtUsd(d.cost) : "$0 rework"}
                  </span>
                  <span className="rounded bg-surface-subtle px-2 py-0.5 font-mono font-medium tabular-nums text-body border border-border-hairline">
                    {d.finished ? `${fmtPct(d.firstTimeFixRate)} FTF` : "No completed jobs"}
                  </span>
                </div>
              </div>
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
                role="img"
                aria-label={`${d.name}: ${d.cost > 0 ? fmtUsd(d.cost) : "no rework"}, ${d.finished ? `${fmtPct(d.firstTimeFixRate)} first-time-fix` : "no finished jobs"}`}
              >
                <div
                  style={{ width: `${d.cost > 0 ? Math.max(pct, 3) : 100}%`, opacity: d.cost === 0 ? 0.4 : 1 }}
                  className={`h-full rounded-full ${d.cost === 0 ? "bg-slate-300" : weak ? "bg-rework-rose" : "bg-brand-navy"}`}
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

      <p className="mt-4 border-t border-border-hairline pt-3 text-xs text-body">
        Bar = estimated rework cost ($280 / return visit). Rose bar + badge marks subcontractors below 60% FTF.
      </p>
    </div>
  );
}
