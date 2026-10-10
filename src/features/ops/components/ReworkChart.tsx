import { fmtEur, fmtPct } from "@/lib/domain";
import { EmptyState } from "@/components/ui/EmptyState";

const COST_PER_REVISIT_EUR = 280;
const WEAK_FTF_THRESHOLD = 0.6;

export type ChartRow = {
  name: string;
  reworkVisits: number;
  firstTimeFixRate: number;
  finished: number;
};

// Rework cost (€) by subcontractor.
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
    .map((r) => ({ ...r, cost: r.reworkVisits * COST_PER_REVISIT_EUR }))
    .sort((a, b) => b.cost - a.cost);

  const max = Math.max(1, ...data.map((d) => d.cost));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <ul className="space-y-4">
        {data.map((d) => {
          const weak = d.firstTimeFixRate < WEAK_FTF_THRESHOLD && d.finished > 0;
          const pct = (d.cost / max) * 100;
          return (
            <li key={d.name}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800" title={d.name}>
                  {d.name}
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  {weak && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
                      Below 60% FTF
                    </span>
                  )}
                  <span className={`font-semibold tabular-nums ${d.cost === 0 ? "text-slate-500" : "text-slate-900"}`}>
                    {d.cost > 0 ? fmtEur(d.cost) : "no rework"}
                  </span>
                  <span className={`text-xs tabular-nums ${weak ? "font-medium text-rose-700" : "text-slate-500"}`}>
                    {d.finished ? `${fmtPct(d.firstTimeFixRate)} FTF` : "no finished jobs"}
                  </span>
                </span>
              </div>
              <div
                className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"
                role="img"
                aria-label={`${d.name}: ${d.cost > 0 ? fmtEur(d.cost) : "no rework"}, ${d.finished ? `${fmtPct(d.firstTimeFixRate)} first-time-fix` : "no finished jobs"}`}
              >
                <div
                  className={`h-full rounded-full ${d.cost === 0 ? "bg-slate-300" : weak ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{ width: `${d.cost > 0 ? Math.max(pct, 2) : 100}%`, opacity: d.cost === 0 ? 0.5 : 1 }}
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
              <td>{fmtEur(d.cost)}</td>
              <td>{d.finished ? fmtPct(d.firstTimeFixRate) : "—"}</td>
              <td>{d.reworkVisits}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-3 text-xs text-slate-500">Bar = estimated rework cost (€280 / return visit). Badge marks first-time-fix below 60%.</p>
    </div>
  );
}
