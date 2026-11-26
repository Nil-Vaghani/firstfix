import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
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
      <div className="border-b border-border-hairline pb-4">
        <h1 className="text-[32px] leading-[40px] font-bold tracking-tight text-ink">My Jobs</h1>
        <p className="mt-1 text-sm text-body">
          {user.name} · {deInstaller.listSubtitle}
        </p>
      </div>

      <section aria-label={`Open (${open.length})`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">
            Open Jobs ({open.length})
          </h2>
          <span className="text-sm text-body">Tap a job to record checks</span>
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
            const pct = g.requiredTotal ? Math.round((g.requiredPassing / g.requiredTotal) * 100) : 0;
            const actionLabel = g.canSubmit
              ? "Review & submit"
              : g.requiredPassing > 0
                ? "Continue"
                : "Start";

            return (
              <Link
                key={j.id}
                href={`/install/${j.id}`}
                className={`block min-h-11 rounded-xl border bg-surface p-5 transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                  rework
                    ? "border-rose-300 border-l-4 border-l-rework-rose hover:border-rose-400"
                    : "border-border-hairline hover:border-slate-400"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-body">
                    {j.jobNumber} · {jobTypeLabelDe(j.type)}
                  </span>
                  <StatusBadge status={j.status} lang="en" />
                </div>
                <h3 className="mt-1.5 text-lg font-semibold leading-snug text-ink">
                  {j.building.street}, {j.building.city}
                </h3>
                <div className="mt-1 text-sm text-body">
                  Scheduled {dateFmt.format(j.scheduledDate)}
                </div>

                {rework && (
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-sm font-semibold text-rework-rose">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-rework-rose" aria-hidden="true" />
                    <span>{deInstaller.reworkPriority}</span>
                  </div>
                )}

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold tabular-nums text-ink">
                      {g.requiredPassing}/{g.requiredTotal} checks
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        g.canSubmit ? "text-pass-green" : "text-brand-navy"
                      }`}
                    >
                      {g.canSubmit && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
                      {actionLabel}
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                    role="progressbar"
                    aria-label={`${j.jobNumber} progress`}
                    aria-valuemin={0}
                    aria-valuemax={g.requiredTotal}
                    aria-valuenow={g.requiredPassing}
                  >
                    <div
                      className={`h-full transition-[width,background-color] duration-200 ${
                        g.canSubmit ? "bg-pass-green" : "bg-brand-navy"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
          {open.length === 0 && <EmptyState title={deEmptyStates.noOpenJobs.title} description={deEmptyStates.noOpenJobs.description} />}
        </div>
      </section>

      <section aria-label="Completed / In Review">
        <h2 className="mb-3 text-base font-semibold text-ink">
          Completed / In Review ({done.length})
        </h2>
        <div className="space-y-2.5">
          {done.map((j) => (
            <Link
              key={j.id}
              href={`/install/${j.id}`}
              className="block min-h-11 rounded-xl border border-border-hairline bg-surface p-4 transition-[border-color,background-color] hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium text-body">
                  {j.jobNumber} · {jobTypeLabelDe(j.type)}
                </span>
                <StatusBadge status={j.status} lang="en" />
              </div>
              <div className="mt-1.5 text-base font-semibold text-ink">
                {j.building.street}, {j.building.city}
              </div>
              <div className="mt-1 text-sm text-body">
                Scheduled {dateFmt.format(j.scheduledDate)}
              </div>
            </Link>
          ))}
          {done.length === 0 && <EmptyState title={deEmptyStates.noCompletedJobs.title} description={deEmptyStates.noCompletedJobs.description} />}
        </div>
      </section>

      {/* Pagination */}
      {total > JOBS_PER_PAGE && (
        <nav className="flex items-center justify-between border-t border-border-hairline pt-4 text-sm" aria-label="Pagination">
          <div className="text-body tabular-nums">
            Page {pageNum} · {total} jobs
          </div>
          <div className="flex gap-2">
            {pageNum > 1 && (
              <Link
                href={`?page=${pageNum - 1}`}
                className="inline-flex min-h-11 items-center rounded-lg border border-border-hairline bg-surface px-4 py-2 font-semibold text-ink hover:bg-slate-50"
              >
                ← Previous
              </Link>
            )}
            {pageNum * JOBS_PER_PAGE < total && (
              <Link
                href={`?page=${pageNum + 1}`}
                className="inline-flex min-h-11 items-center rounded-lg border border-border-hairline bg-surface px-4 py-2 font-semibold text-ink hover:bg-slate-50"
              >
                Next →
              </Link>
            )}
          </div>
        </nav>
      )}

      <p className="text-center text-sm text-body">{deInstaller.listHelp}</p>
    </div>
  );
}
