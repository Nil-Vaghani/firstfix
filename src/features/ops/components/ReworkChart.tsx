import { fmtEur, fmtPct } from "@/lib/domain";

const COST_PER_REVISIT_EUR = 280;

export type ChartRow = {
  name: string;
  reworkVisits: number;
  firstTimeFixRate: number;
  finished: number;
};

// Horizontal bar chart of rework cost (€) by subcontractor.
// Pure SVG so it server-renders with no client JS and no chart dependency.
export function ReworkChart({ rows }: { rows: ChartRow[] }) {
  const data = rows
    .map((r) => ({ ...r, cost: r.reworkVisits * COST_PER_REVISIT_EUR }))
    .sort((a, b) => b.cost - a.cost);

  const max = Math.max(1, ...data.map((d) => d.cost));
  const rowH = 38;
  const labelW = 190;
  const barMaxW = 360;
  const valueW = 90;
  const width = labelW + barMaxW + valueW;
  const height = data.length * rowH + 8;

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-4">
      <svg width={width} height={height} role="img" aria-label="Rework cost by subcontractor">
        {data.map((d, i) => {
          const y = i * rowH + 4;
          const w = (d.cost / max) * barMaxW;
          const weak = d.firstTimeFixRate < 0.6 && d.finished > 0;
          const fill = d.cost === 0 ? "#cbd5e1" : weak ? "#e11d48" : "#10b981";
          return (
            <g key={d.name}>
              <text x={labelW - 10} y={y + rowH / 2} textAnchor="end" dominantBaseline="middle" fontSize="12" fill="#334155">
                {d.name.length > 26 ? d.name.slice(0, 25) + "…" : d.name}
              </text>
              <rect x={labelW} y={y + 6} width={Math.max(w, d.cost > 0 ? 2 : 0)} height={rowH - 16} rx="3" fill={fill} />
              <text x={labelW + Math.max(w, 2) + 8} y={y + rowH / 2} dominantBaseline="middle" fontSize="12" fontWeight="600" fill={d.cost === 0 ? "#94a3b8" : "#0f172a"}>
                {d.cost > 0 ? `${fmtEur(d.cost)}  ·  ${fmtPct(d.firstTimeFixRate)} FTF` : "no rework"}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-xs text-slate-400">Bar = estimated rework cost (€280 / return visit). Red = first-time-fix below 60%.</p>
    </div>
  );
}
