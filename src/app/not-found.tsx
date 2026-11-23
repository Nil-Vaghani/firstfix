import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center">
        <span className="text-4xl font-extrabold text-slate-300">404</span>
        <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-900">Page Not Found</h2>
        <p className="mt-2 text-sm text-slate-500">
          The requested page or job could not be found.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800"
          >
            Go Home
          </Link>
          <Link
            href="/ops"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ops Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
