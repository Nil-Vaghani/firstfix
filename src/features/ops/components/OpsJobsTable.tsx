"use client";

import { useState, useMemo, Fragment } from "react";
import Link from "next/link";
import { Search, X, ChevronDown, ChevronRight, CheckCircle2 } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TYPE_LABEL, formatCheckLabel, checkPasses, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";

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

interface OpsJobsTableProps {
  jobs: JobRowItem[];
  initialExpandedId?: string | null;
}

export function OpsJobsTable({ jobs, initialExpandedId = null }: OpsJobsTableProps) {
  const [filter, setFilter] = useState<"all" | "review" | "rework">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedJobId, setExpandedJobId] = useState<string | null>(initialExpandedId);
  const [showAll, setShowAll] = useState(false);

  // Counts for instant AJAX filter tabs
  const counts = useMemo(() => {
    return {
      all: jobs.length,
      review: jobs.filter((j) => j.status === JobStatus.SUBMITTED).length,
      rework: jobs.filter((j) => j.status === JobStatus.REWORK).length,
    };
  }, [jobs]);

  // Instant reactive client-side filtering and search
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      // 1. Filter by category
      if (filter === "review" && job.status !== JobStatus.SUBMITTED) return false;
      if (filter === "rework" && job.status !== JobStatus.REWORK) return false;

      // 2. Search query match
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesJobNo = job.jobNumber.toLowerCase().includes(query);
        const matchesInstaller = job.installerName.toLowerCase().includes(query);
        const matchesAddress = `${job.building.street} ${job.building.city}`.toLowerCase().includes(query);
        const matchesSub = job.subcontractor.name.toLowerCase().includes(query);
        return matchesJobNo || matchesInstaller || matchesAddress || matchesSub;
      }

      return true;
    });
  }, [jobs, filter, searchQuery]);

  const visibleJobs = useMemo(() => {
    if (showAll || searchQuery.trim() || filter !== "all" || initialExpandedId) {
      return filteredJobs;
    }
    return filteredJobs.slice(0, 15);
  }, [filteredJobs, showAll, searchQuery, filter, initialExpandedId]);

  return (
    <div className="space-y-4">
      {/* Top Filter and Search Bar with AJAX-fast responsiveness */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Segmented Filter Control */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border-hairline bg-surface-subtle p-1">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === "all"
                ? "bg-surface text-ink border border-border-hairline"
                : "text-body hover:text-ink"
            }`}
          >
            All Jobs
            <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${filter === "all" ? "bg-brand-navy text-white" : "bg-slate-200 text-ink"}`}>
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter("review")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === "review"
                ? "bg-surface text-ink border border-border-hairline"
                : "text-body hover:text-ink"
            }`}
          >
            Awaiting Review
            <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${filter === "review" ? "bg-review-amber text-white" : "bg-slate-200 text-ink"}`}>
              {counts.review}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter("rework")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === "rework"
                ? "bg-surface text-ink border border-border-hairline"
                : "text-body hover:text-ink"
            }`}
          >
            Rework Open
            <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${filter === "rework" ? "bg-rework-rose text-white" : "bg-slate-200 text-ink"}`}>
              {counts.rework}
            </span>
          </button>
        </div>

        {/* Instant Search Bar */}
        <div className="relative min-w-[240px] sm:max-w-xs">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search job #, address, technician…"
            className="w-full rounded-xl border border-slate-300/90 bg-white/95 px-3 py-1.5 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none transition-[border-color,box-shadow] shadow-2xs"
          />
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-2 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Table Container */}
      {filteredJobs.length === 0 ? (
        <EmptyState
          title={searchQuery ? "No matching jobs found" : filter === "review" ? "Nothing awaiting review" : "No rework open"}
          description={searchQuery ? `No jobs found matching "${searchQuery}". Try a different search term or clear the filter.` : "All caught up! Switch filters to inspect other jobs."}
          action={
            (searchQuery || filter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setFilter("all");
                }}
                className="inline-flex min-h-10 items-center rounded-xl bg-white px-4 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 transition-[background-color,transform] active:scale-95 cursor-pointer"
              >
                Reset filters &amp; search
              </button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-hairline bg-surface">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50/90 text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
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
              {visibleJobs.map((j) => {
                const isExpanded = expandedJobId === j.id;
                const passingChecks = j.checks.filter((c) => checkPasses(c as unknown as CheckLike)).length;
                const totalRequired = j.checks.filter((c) => c.required).length;

                const visibleJobs = useMemo(() => {
    if (showAll || searchQuery.trim() || filter !== "all" || initialExpandedId) {
      return filteredJobs;
    }
    return filteredJobs.slice(0, 15);
  }, [filteredJobs, showAll, searchQuery, filter, initialExpandedId]);

  return (
                  <Fragment key={j.id}>
                    <tr className="group transition-colors hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedJobId(isExpanded ? null : j.id)}
                            className="flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Toggle Quick Preview"
                            aria-expanded={isExpanded}
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <Link
                            href={`/ops/jobs/${j.id}`}
                            className="font-bold text-slate-900 hover:text-emerald-700 transition-colors"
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
                        <div className="text-xs text-body">{j.building.postalCode} {j.building.city}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        <div className="font-semibold text-slate-800">{j.subcontractor.name}</div>
                        <div className="text-[11px] text-slate-500">Tech: {j.installerName}</div>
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
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 shadow-2xs active:scale-95 transition-[border-color,color,transform]"
                        >
                          Inspect &rarr;
                        </Link>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70 border-t border-slate-100">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/40 p-4 shadow-2xs">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                                  Checklist Preview
                                </span>
                                <span className="text-xs font-mono font-bold text-slate-700">
                                  {j.jobNumber}
                                </span>
                                <span className="text-xs text-slate-400">·</span>
                                <span className="text-xs text-slate-600 font-medium">
                                  {j.visits.length} visit{j.visits.length === 1 ? "" : "s"} recorded
                                </span>
                              </div>
                              <Link
                                href={`/ops/jobs/${j.id}`}
                                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 transition-colors"
                              >
                                Full Job Details &rarr;
                              </Link>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                              {j.checks.map((c) => {
                                const passes = checkPasses(c as unknown as CheckLike);
                                const visibleJobs = useMemo(() => {
    if (showAll || searchQuery.trim() || filter !== "all" || initialExpandedId) {
      return filteredJobs;
    }
    return filteredJobs.slice(0, 15);
  }, [filteredJobs, showAll, searchQuery, filter, initialExpandedId]);

  return (
                                  <div
                                    key={c.id}
                                    className={`rounded-lg border p-2.5 bg-white shadow-2xs ${
                                      passes ? "border-emerald-200" : c.required ? "border-rose-200" : "border-slate-200"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-semibold text-slate-800 truncate" title={formatCheckLabel(c)}>
                                        {formatCheckLabel(c)}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                          passes ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                                        }`}
                                      >
                                        {passes ? (
                                          <>
                                            <CheckCircle2 className="h-2.5 w-2.5" /> Pass
                                          </>
                                        ) : (
                                          "Open"
                                        )}
                                      </span>
                                    </div>
                                    {c.valueText && (
                                      <div className="mt-1 font-mono text-[11px] text-slate-600">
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
          {!showAll && filteredJobs.length > visibleJobs.length && (
            <div className="border-t border-border-hairline bg-surface-subtle px-4 py-3 text-center">
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="inline-flex min-h-10 items-center rounded-lg border border-border-hairline bg-surface px-4 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
              >
                Show all {filteredJobs.length} jobs
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
