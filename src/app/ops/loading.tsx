export default function OpsLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading operations dashboard">
      <div className="border-b border-border-hairline pb-5">
        <div className="h-8 w-64 rounded-lg bg-slate-200" />
        <div className="mt-2 h-4 w-96 max-w-full rounded bg-slate-200" />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-xl border border-border-hairline bg-surface p-5 space-y-3">
            <div className="h-4 w-28 rounded bg-slate-200" />
            <div className="h-9 w-24 rounded bg-slate-200" />
            <div className="h-3.5 w-36 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="h-12 rounded-xl border border-border-hairline bg-surface-subtle" />

      <div className="rounded-xl border border-border-hairline bg-surface p-6 space-y-4">
        <div className="h-5 w-48 rounded bg-slate-200" />
        <div className="h-32 w-full rounded bg-slate-100" />
      </div>
    </div>
  );
}
