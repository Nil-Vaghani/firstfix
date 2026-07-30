import Link from "next/link";
import { prisma } from "@/lib/db";
import { metrics, fmtPct, fmtEur, type JobLike } from "@/lib/domain";

// Revalidate every 60 seconds (show cached data, revalidate in background)
export const revalidate = 60;
export const dynamic = "force-dynamic";

export default async function Home() {
  const jobs = (await prisma.job.findMany({
    include: { checks: true, visits: true },
  })) as unknown as JobLike[];
  const m = metrics(jobs);

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600">
          Contractor quality management for heat-pump rollouts
        </p>
        <h1 className="mt-2 max-w-3xl text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">
          Stop paying for the second visit.
        </h1>
        <p className="mt-4 max-w-2xl text-slate-600">
          As heat-pump installs scale across thousands of units, the silent cost killer is the{" "}
          <span className="font-medium text-slate-900">Mehrfachanfahrt</span> — the rework trip that
          happens because a job was marked &ldquo;done&rdquo; without proof. FirstFix puts a
          verification gate between the installer and &ldquo;done,&rdquo; then shows operations exactly
          where first-time-fix is leaking and which subcontractors are driving it.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/ops"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Open the ops dashboard →
          </Link>
          <Link
            href="/install"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Try the installer app
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="First-time-fix rate" value={fmtPct(m.firstTimeFixRate)} sub={`${m.firstTimeFix} of ${m.finishedJobs} finished jobs`} />
        <Stat label="Repeat visits (Mehrfachanfahrten)" value={String(m.reworkVisits)} sub="avoidable return trips" tone="rose" />
        <Stat label="Est. rework cost" value={fmtEur(m.estReworkCostEur)} sub="@ €280 per return visit" tone="rose" />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">The cost of scaling without a gate</p>
        <p className="mt-2 text-2xl font-bold sm:text-3xl">
          {fmtEur(m.reworkCostPer1000Units)} in avoidable return visits <span className="text-slate-400">per 1,000 installs</span>
        </p>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          At the current first-time-fix rate, every thousand units added to the rollout carries this much
          rework cost. Lifting first-time-fix by ten points pays for the tool many times over — and the
          curve only steepens as volume grows.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Step n={1} title="Installer can't fake 'done'" body="Every required photo, meter reading and sign-off is enforced on-site. Out-of-range readings are caught before the crew leaves." />
        <Step n={2} title="Ops sees the leak live" body="First-time-fix rate, open rework and the euro cost of repeat visits — per region, per subcontractor." />
        <Step n={3} title="Bad subcontractors surface" body="Scorecards rank partners by first-time-fix and rework so procurement can act on data, not anecdotes." />
      </section>
    </div>
  );
}

function Stat({ label, value, sub, tone = "emerald" }: { label: string; value: string; sub: string; tone?: "emerald" | "rose" }) {
  const ring = tone === "rose" ? "ring-rose-100" : "ring-emerald-100";
  const text = tone === "rose" ? "text-rose-600" : "text-emerald-600";
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-5 ring-4 ${ring}`}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${text}`}>{value}</div>
      <div className="mt-1 text-sm text-slate-500">{sub}</div>
    </div>
  );
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="grid h-7 w-7 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white">{n}</div>
      <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{body}</p>
    </div>
  );
}
