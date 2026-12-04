/**
 * Loading skeleton components for async pages.
 * Show while data is being fetched, improving perceived performance.
 */

export function JobCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-border-hairline bg-surface p-4">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="h-5 w-40 rounded-md bg-slate-200"></div>
          <div className="h-3 w-32 rounded-md bg-slate-100"></div>
        </div>
        <div className="h-6 w-20 rounded-full bg-slate-200"></div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-slate-100"></div>
        <div className="h-3 w-3/4 rounded bg-slate-100"></div>
      </div>
    </div>
  );
}

export function JobDetailSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-48 rounded bg-slate-200"></div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="space-y-3">
          <div className="h-4 w-32 rounded bg-slate-200"></div>
          <div className="h-3 w-48 rounded bg-slate-100"></div>
          <div className="h-3 w-40 rounded bg-slate-100"></div>
        </div>
      </div>
      <div className="space-y-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-start justify-between">
              <div className="h-4 w-48 rounded bg-slate-200"></div>
              <div className="h-4 w-8 rounded bg-slate-100"></div>
            </div>
            <div className="mt-3 h-8 w-24 rounded bg-slate-100"></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OpsMetricsSkeleton() {
  // Mirrors the 3-column dashboard KPI grid + illustrative projection strip
  // so loading and final layouts align without jumps.
  return (
    <div className="space-y-4 animate-pulse" aria-hidden="true">
      <div className="grid gap-4 md:grid-cols-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="rounded-xl border border-border-hairline bg-surface p-5">
            <div className="h-3 w-32 rounded bg-slate-200"></div>
            <div className="mt-2 h-9 w-24 rounded bg-slate-100"></div>
            <div className="mt-2 h-3 w-36 rounded bg-slate-100"></div>
          </div>
        ))}
      </div>
      <div className="h-12 rounded-xl border border-border-hairline bg-surface-subtle" />
      <div className="rounded-xl border border-border-hairline bg-surface p-4">
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-8 w-full rounded bg-slate-100"></div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-border-hairline bg-surface p-4">
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-6 w-full rounded bg-slate-100"></div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PageLayoutSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      {[...Array(3)].map((_, i) => (
        <JobCardSkeleton key={i} />
      ))}
    </div>
  );
}
