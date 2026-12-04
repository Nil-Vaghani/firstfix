import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-border-hairline bg-surface p-8 text-center">
        <span className="text-4xl font-heading font-bold tabular-nums text-body">404</span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-ink">Page Not Found</h1>
        <p className="mt-2 text-sm text-body">
          The requested page or job could not be found.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Go Home
          </Link>
          <Link
            href="/ops"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-hairline bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-slate-50"
          >
            Ops Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
