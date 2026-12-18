"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { fmtPct, fmtUsd } from "@/lib/domain";

export interface ScorecardRow {
  subcontractorId: string;
  name: string;
  region: string;
  totalJobs: number;
  finished: number;
  firstTimeFixRate: number;
  reworkVisits: number;
  reworkCostUsd: number;
}

type SortKey = "name" | "totalJobs" | "firstTimeFixRate" | "reworkVisits" | "reworkCostUsd";

export function ScorecardTable({ rows }: { rows: ScorecardRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("firstTimeFixRate");
  const [sortAsc, setSortAsc] = useState(true);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") {
        cmp = a.name.localeCompare(b.name);
      } else {
        cmp = a[sortKey] - b[sortKey];
      }
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === "name" || key === "firstTimeFixRate");
    }
  };

  const maxCost = useMemo(() => Math.max(1, ...rows.map((r) => r.reworkCostUsd)), [rows]);

  const sortBtn = (key: SortKey, label: string, alignRight = false) => (
    <button
      type="button"
      onClick={() => toggleSort(key)}
      className={`inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-body hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded ${
        alignRight ? "ml-auto" : ""
      }`}
    >
      <span>{label}</span>
      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-border-hairline bg-surface">
      <table className="w-full min-w-table-scorecard xl:min-w-0 text-sm">
        <thead className="border-b border-border-hairline bg-surface-subtle text-left text-xs font-semibold uppercase tracking-wider text-body">
          <tr>
            <th scope="col" className="px-4 py-3">
              {sortBtn("name", "Subcontractor")}
            </th>
            <th scope="col" className="px-3 py-3">
              Region
            </th>
            <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
              {sortBtn("totalJobs", "Jobs", true)}
            </th>
            <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
              {sortBtn("firstTimeFixRate", "FTF Rate", true)}
            </th>
            <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
              {sortBtn("reworkVisits", "Repeat Visits", true)}
            </th>
            <th scope="col" className="px-4 py-3 text-right whitespace-nowrap min-w-col-driver">
              {sortBtn("reworkCostUsd", "Callback Cost", true)}
            </th>
            <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-hairline">
          {sorted.map((row) => {
            const onTarget = row.finished > 0 && row.firstTimeFixRate >= 0.9;
            const weak = row.finished > 0 && row.firstTimeFixRate < 0.6;
            const pct = (row.reworkCostUsd / maxCost) * 100;
            const chip =
              row.finished === 0
                ? { label: "Pending", cls: "bg-slate-100 text-body ring-border-hairline" }
                : onTarget
                  ? { label: "On target", cls: "bg-success-bg text-pass-green ring-success-border" }
                  : weak
                    ? { label: "Below target", cls: "bg-danger-bg text-rework-rose ring-danger-border" }
                    : { label: "Review", cls: "bg-warning-bg text-review-amber ring-warning-border" };

            return (
              <tr key={row.subcontractorId} className="transition-colors hover:bg-surface-subtle">
                <td className="px-4 py-3 font-semibold text-ink">{row.name}</td>
                <td className="px-3 py-3 text-body whitespace-nowrap">{row.region}</td>
                <td className="px-3 py-3 text-right font-medium tabular-nums text-ink">{row.totalJobs}</td>
                <td className="px-3 py-3 text-right font-bold tabular-nums text-ink whitespace-nowrap">
                  {row.finished > 0 ? fmtPct(row.firstTimeFixRate) : "—"}
                </td>
                <td className="px-3 py-3 text-right font-medium tabular-nums text-ink">
                  {row.reworkVisits}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-col items-end gap-1">
                    <span className={`font-semibold tabular-nums whitespace-nowrap ${weak && row.reworkCostUsd > 0 ? "text-rework-rose" : "text-ink"}`}>
                      {fmtUsd(row.reworkCostUsd)}
                    </span>
                    <div
                      className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-100"
                      role="img"
                      aria-label={`${row.name}: ${fmtUsd(row.reworkCostUsd)} callback cost, ${row.finished > 0 ? `${fmtPct(row.firstTimeFixRate)} FTF (${chip.label})` : "pending"}`}
                    >
                      <div
                        className={`h-full rounded-full ${row.reworkCostUsd === 0 ? "bg-slate-300" : weak ? "bg-rework-rose" : "bg-brand-navy"}`}
                        style={{ width: `${row.reworkCostUsd > 0 ? Math.max(pct, 6) : 100}%`, opacity: row.reworkCostUsd === 0 ? 0.45 : 1 }}
                      />
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${chip.cls}`}>
                    {chip.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
