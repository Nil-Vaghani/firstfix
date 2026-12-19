"use client";

import { useState, useEffect, Fragment } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X, ChevronDown, ChevronRight, CheckCircle2 } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TYPE_LABEL, formatCheckLabel, formatCityStateZip, checkPasses, type CheckLike } from "@/lib/domain";

export interface JobRowItem {
  id: string;
  jobNumber: string;
  type: string;
  status: string;
  scheduledDate: Date | string;
  installerName: string;
  building: {
    street: string;
    city: string;
    postalCode: string;
    units: number;
    heatingType?: string | null;
  };
  subcontractor: {
    id: string;
    name: string;
    region?: string | null;
  };
  visits: Array<{
    id: string;
    date: Date | string;
    reason: string;
  }>;
  checks: Array<{
    id: string;
    label?: string | null;
    labelDe?: string | null;
    type: string;
    required: boolean;
    done: boolean;
    valueText?: string | null;
    unit?: string | null;
    expectedMin?: number | null;
    expectedMax?: number | null;
    photoStatus?: string | null;
    photoId?: string | null;
  }>;
}

type OpsFilter = "all" | "review" | "rework";

interface OpsJobsTableProps {
  jobs: JobRowItem[];
  counts: { all: number; review: number; rework: number };
  totalFiltered: number;
  page: number;
  pageSize: number;
  initialFilter?: OpsFilter;
  initialQuery?: string;
  initialExpandedId?: string | null;
}

function buildOpsHref(params: { filter: OpsFilter; q: string; page: number }): string {
  const sp = new URLSearchParams();
  if (params.filter !== "all") sp.set("filter", params.filter);
  if (params.q.trim()) sp.set("q", params.q.trim());
  if (params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/ops?${qs}` : "/ops";
}

export function OpsJobsTable({
  jobs,
  counts,
  totalFiltered,
  page,
  pageSize,
  initialFilter = "all",
  initialQuery = "",
  initialExpandedId = null,
}: OpsJobsTableProps) {
  const router = useRouter();
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(initialExpandedId);
  const filter = initialFilter;

  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setSearchQuery(initialQuery);
  }

  // Debounce server-side search navigation so typing stays smooth without fetching all jobs.
  useEffect(() => {
    if (searchQuery.trim() === initialQuery.trim()) return;
    const timer = setTimeout(() => {
      router.push(buildOpsHref({ filter, q: searchQuery, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, initialQuery, filter, router]);

  const handleFilterChange = (nextFilter: OpsFilter) => {
    router.push(buildOpsHref({ filter: nextFilter, q: searchQuery, page: 1 }));
  };

  const handleReset = () => {
    setSearchQuery("");
    router.push("/ops");
  };

  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const startRow = totalFiltered === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(totalFiltered, page * pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Segmented Filter Control */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border-hairline bg-surface-subtle p-1">
          <button
            type="button"
            onClick={() => handleFilterChange("all")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === "all"
                ? "bg-surface text-ink border border-border-hairline"
                : "text-body hover:text-ink"
            }`}
          >
            All Jobs
            <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${filter === "all" ? "bg-brand-navy text-white" : "bg-slate-200 text-ink"}`}>
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleFilterChange("review")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === "review"
                ? "bg-surface text-ink border border-border-hairline"
                : "text-body hover:text-ink"
            }`}
          >
            Awaiting Review
            <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${filter === "review" ? "bg-review-amber text-white" : "bg-slate-200 text-ink"}`}>
              {counts.review}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleFilterChange("rework")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === "rework"
                ? "bg-surface text-ink border border-border-hairline"
                : "text-body hover:text-ink"
            }`}
          >
            Rework Open
            <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${filter === "rework" ? "bg-rework-rose text-white" : "bg-slate-200 text-ink"}`}>
              {counts.rework}
            </span>
          </button>
        </div>

        {/* Server-backed Search Bar */}
        <div className="relative min-w-search-box sm:max-w-xs">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search jobs by number, address, technician, or contractor"
            placeholder="Search job #, address, technician…"
            className="w-full rounded-xl border border-border-hairline bg-surface px-3 py-1.5 pl-9 pr-8 text-xs text-ink placeholder:text-muted focus:border-brand-navy focus:ring-2 focus:ring-focus-ring/20 focus:outline-none transition-[border-color,box-shadow]"
          />
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted" aria-hidden="true" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                router.push(buildOpsHref({ filter, q: "", page: 1 }));
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-2 text-xs font-bold text-body hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Table Container */}
      {jobs.length === 0 ? (
        <EmptyState
          title={searchQuery ? "No matching jobs found" : filter === "review" ? "Nothing awaiting review" : "No rework open"}
          description={searchQuery ? `No jobs found matching "${searchQuery}". Try a different search term or clear the filter.` : "All caught up! Switch filters to inspect other jobs."}
          action={
            (searchQuery || filter !== "all") && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-10 items-center rounded-xl bg-white px-4 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 transition-[background-color,transform] active:scale-95 cursor-pointer"
              >
                Reset filters &amp; search
              </button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-hairline bg-surface">
          <table className="w-full min-w-table-ops text-sm">
            <thead className="bg-slate-50/90 text-left text-xs uppercase tracking-wider text-slate-600 border-b border-slate-200/80">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Job Number</th>
                <th scope="col" className="px-4 py-3 font-semibold">Workflow</th>
                <th scope="col" className="px-4 py-3 font-semibold">Building Address</th>
                <th scope="col" className="px-4 py-3 font-semibold">Partner Contractor</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Visits</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => {
                const isExpanded = expandedJobId === j.id;
                const passingChecks = j.checks.filter((c) => checkPasses(c as unknown as CheckLike)).length;
                const totalRequired = j.checks.filter((c) => c.required).length;

                return (
                  <Fragment key={j.id}>
                    <tr className="group transition-colors hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedJobId(isExpanded ? null : j.id)}
                            className="flex h-5 w-5 items-center justify-center rounded text-body hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Toggle Quick Preview"
                            aria-label={`Toggle preview for ${j.jobNumber}`}
                            aria-expanded={isExpanded}
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <Link
                            href={`/ops/jobs/${j.id}`}
                            className="font-bold text-ink hover:text-brand-navy hover:underline transition-colors"
                          >
                            {j.jobNumber}
                          </Link>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600 font-medium text-xs">
                        {TYPE_LABEL[j.type] ?? j.type}
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-xs">
                        <div className="font-medium text-slate-800">{j.building.street}</div>
                        <div className="text-xs text-body">{formatCityStateZip(j.building.city, j.building.postalCode)}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        <div className="font-semibold text-slate-800">{j.subcontractor.name}</div>
                        <div className="text-xs text-body">Tech: {j.installerName}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-xs">
                        {j.visits.length > 1 ? (
                          <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700 ring-1 ring-inset ring-rose-200">
                            {j.visits.length} visits
                          </span>
                        ) : (
                          <span className="text-slate-600 font-medium">1 visit</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={j.status} />
                          <span className="text-xs font-bold tabular-nums text-body">
                            ({passingChecks}/{totalRequired})
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Link
                          href={`/ops/jobs/${j.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border-hairline bg-surface px-2.5 py-1 text-xs font-bold text-ink hover:border-brand-navy hover:text-brand-navy active:scale-95 transition-[border-color,color,transform]"
                        >
                          Inspect &rarr;
                        </Link>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-surface-subtle border-t border-border-hairline">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="rounded-xl border border-border-hairline bg-surface p-4">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold uppercase tracking-wider text-body">
                                  Checklist Preview
                                </span>
                                <span className="text-xs font-bold tabular-nums text-ink">
                                  {j.jobNumber}
                                </span>
                                <span className="text-xs text-muted">·</span>
                                <span className="text-xs text-body font-medium">
                                  {j.visits.length} visit{j.visits.length === 1 ? "" : "s"} recorded
                                </span>
                              </div>
                              <Link
                                href={`/ops/jobs/${j.id}`}
                                className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy hover:underline transition-colors"
                              >
                                Full Job Details &rarr;
                              </Link>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                              {j.checks.map((c) => {
                                const passes = checkPasses(c as unknown as CheckLike);
                                return (
                                  <div
                                    key={c.id}
                                    className={`rounded-lg border p-2.5 bg-surface-subtle ${
                                      passes ? "border-success-border" : c.required ? "border-danger-border" : "border-border-hairline"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-ink truncate" title={formatCheckLabel(c)}>
                                        {formatCheckLabel(c)}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-0.5 text-xs font-bold px-1.5 py-0.5 rounded-full ${
                                          passes ? "bg-success-bg text-pass-green" : "bg-danger-bg text-rework-rose"
                                        }`}
                                      >
                                        {passes ? (
                                          <>
                                            <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" /> Pass
                                          </>
                                        ) : (
                                          "Open"
                                        )}
                                      </span>
                                    </div>
                                    {c.valueText && (
                                      <div className="mt-1 text-xs tabular-nums text-body">
                                        Value: {c.valueText} {c.unit ?? ""}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {totalFiltered > pageSize && (
            <nav
              aria-label="Jobs pagination"
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline bg-surface-subtle px-4 py-3 text-xs"
            >
              <span className="font-medium tabular-nums text-body">
                Showing {startRow}–{endRow} of {totalFiltered} jobs · Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                {page > 1 && (
                  <Link
                    href={buildOpsHref({ filter, q: searchQuery, page: page - 1 })}
                    className="inline-flex min-h-9 items-center rounded-lg border border-border-hairline bg-surface px-3 py-1.5 font-semibold text-ink hover:bg-slate-50"
                  >
                    &larr; Previous
                  </Link>
                )}
                {page < totalPages && (
                  <Link
                    href={buildOpsHref({ filter, q: searchQuery, page: page + 1 })}
                    className="inline-flex min-h-9 items-center rounded-lg border border-border-hairline bg-surface px-3 py-1.5 font-semibold text-ink hover:bg-slate-50"
                  >
                    Next &rarr;
                  </Link>
                )}
              </div>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
