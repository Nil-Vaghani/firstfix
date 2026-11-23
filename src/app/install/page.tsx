import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { gateState, EDITABLE_STATUSES, type CheckLike } from "@/lib/domain";
import { deEmptyStates, deInstaller, jobTypeLabelDe } from "@/lib/de";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireServerInstallerOrAbove, getServerOrgId, getServerUserId } from "@/lib/server-auth";

// Revalidate every 30 seconds (installer needs fresher data)
export const revalidate = 30;
export const dynamic = "force-dynamic";

const JOBS_PER_PAGE = 50;

interface InstallerListPageProps {
  searchParams: Promise<{ page?: string }>;
}

export default async function InstallerList(props: InstallerListPageProps) {
  const searchParams = await props.searchParams;
  const pageNum = Math.max(1, parseInt(searchParams.page || "1"));

  await requireServerInstallerOrAbove();
  const userId = await getServerUserId();
  const orgId = await getServerOrgId();

  // Get current user's name for filtering assigned jobs
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });

  if (!user?.name) {
    return (
      <div className="mx-auto w-full max-w-md space-y-6 md:max-w-2xl">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {deInstaller.profileIncomplete}
        </div>
      </div>
    );
  }

  // Fetch paginated jobs assigned to this installer within their organization.
  // Both predicates come from the authenticated Auth.js session (user.name +
  // organizationId) — never from client input — so an installer only ever
  // sees jobs in their own organization, even if another organization reuses
  // the same installer display name.
  // Checks include only the photo id/status needed for the gate counts —
  // never storage object keys.
  const jobs = await prisma.job.findMany({
    where: {
      installerName: user.name,
      organizationId: orgId,
    },
    include: { checks: { include: { photo: { select: { id: true, status: true } } } }, building: true },
    orderBy: { scheduledDate: "asc" },
    skip: (pageNum - 1) * JOBS_PER_PAGE,
    take: JOBS_PER_PAGE,
  });

  // Get total count for pagination
  const total = await prisma.job.count({
    where: { installerName: user.name, organizationId: orgId },
  });

  // Open = editable per the authoritative rule; agrees with server enforcement.
  const todo = jobs.filter((j) => (EDITABLE_STATUSES as readonly string[]).includes(j.status));
  const done = jobs.filter((j) => !(EDITABLE_STATUSES as readonly string[]).includes(j.status));
  // Rework first (highest priority), otherwise earliest scheduled date.
  const open = [...todo.filter((j) => j.status === "REWORK"), ...todo.filter((j) => j.status !== "REWORK")];
  const dateFmt = new Intl.DateTimeFormat("en-US", { day: "2-digit", month: "short" });

  return (
    <div className="mx-auto w-full max-w-md space-y-6 md:max-w-2xl" lang="en">
      <div className="border-b border-slate-200/80 pb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
            Field App
          </span>
          <span className="text-xs text-slate-500">· {user.name}</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">My Jobs</h1>
        <p className="mt-0.5 text-sm text-slate-500">{deInstaller.listSubtitle}</p>
      </div>

      <section aria-label={`Open (${open.length})`}>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Open Jobs ({open.length})
          </h2>
          <span className="text-xs text-slate-400">Tap a job to record checks</span>
        </div>
        <div className="space-y-3">
          {open.map((j) => {
            // Hydrate the photo status loaded with the query so confirmed
            // photos stay confirmed after reload (object keys never leave the server).
            const checks = j.checks.map((c) => ({
              ...c,
              photoStatus: c.photo?.status ?? null,
            })) as unknown as CheckLike[];
            const g = gateState(checks);
            const rework = j.status === "REWORK";
            return (
              <Link
                key={j.id}
                href={`/install/${j.id}`}
                className={`block rounded-2xl border bg-white/95 p-5 shadow-[0_1px_3px_0_rgba(15,23,42,0.03)] transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 ${
                  rework
                    ? "border-rose-300 border-l-4 border-l-rose-500 bg-rose-50/20 hover:border-rose-400"
                    : "border-slate-200/90 hover:border-emerald-500/80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900 tracking-tight text-base">{j.jobNumber}</span>
                  <StatusBadge status={j.status} lang="en" />
                </div>
                <div className="mt-1.5 text-sm text-slate-600 font-medium">
                  {jobTypeLabelDe(j.type)} · {j.building.street}, {j.building.city}
                </div>
                {rework && (
                  <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 border border-rose-200">
                    <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse" aria-hidden="true" />
                    {deInstaller.reworkPriority}
                  </div>
                )}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="font-medium text-slate-500">Scheduled {dateFmt.format(j.scheduledDate)}</span>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold ${g.canSubmit ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200" : "bg-slate-100 text-slate-600"}`}>
                    {g.canSubmit && <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />}
                    {g.requiredPassing}/{g.requiredTotal} checks
                  </span>
                </div>
              </Link>
            );
          })}
          {open.length === 0 && <EmptyState title={deEmptyStates.noOpenJobs.title} description={deEmptyStates.noOpenJobs.description} />}
        </div>
      </section>

      <section aria-label="Completed / In Review">
        <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Completed / In Review ({done.length})
        </h2>
        <div className="space-y-2">
          {done.map((j) => (
            <Link
              key={j.id}
              href={`/install/${j.id}`}
              className="block rounded-xl border border-slate-200/80 bg-white/70 p-3.5 text-sm transition-all hover:bg-white hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">{j.jobNumber}</span>
                <StatusBadge status={j.status} lang="en" />
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{jobTypeLabelDe(j.type)} · {j.building.city}</div>
            </Link>
          ))}
          {done.length === 0 && <EmptyState title={deEmptyStates.noCompletedJobs.title} description={deEmptyStates.noCompletedJobs.description} />}
        </div>
      </section>

      {/* Pagination */}
      {total > JOBS_PER_PAGE && (
        <nav className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm" aria-label="Pagination">
          <div className="text-slate-500">
            Page {pageNum} · {total} jobs
          </div>
          <div className="flex gap-2">
            {pageNum > 1 && (
              <Link
                href={`?page=${pageNum - 1}`}
                className="inline-flex min-h-11 items-center rounded bg-slate-100 px-4 py-2 hover:bg-slate-200"
              >
                ← Previous
              </Link>
            )}
            {pageNum * JOBS_PER_PAGE < total && (
              <Link
                href={`?page=${pageNum + 1}`}
                className="inline-flex min-h-11 items-center rounded bg-slate-100 px-4 py-2 hover:bg-slate-200"
              >
                Next →
              </Link>
            )}
          </div>
        </nav>
      )}

      <p className="text-center text-xs text-slate-500">{deInstaller.listHelp}</p>
    </div>
  );
}
