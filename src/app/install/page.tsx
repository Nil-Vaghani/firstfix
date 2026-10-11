import Link from "next/link";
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

  const userId = await getServerUserId();
  const orgId = await getServerOrgId();
  await requireServerInstallerOrAbove();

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
  const dateFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit" });

  return (
    <div className="mx-auto w-full max-w-md space-y-6 md:max-w-2xl" lang="de">
      <div>
        <h1 className="text-xl font-bold">Meine Aufträge</h1>
        <p className="text-sm text-slate-500">{deInstaller.listSubtitle}</p>
      </div>

      <section aria-label={`Offen (${open.length})`}>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Offen ({open.length})</h2>
        <div className="space-y-2">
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
              <Link key={j.id} href={`/install/${j.id}`} className={`block rounded-xl border bg-white p-4 hover:bg-emerald-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 ${rework ? "border-rose-300 hover:border-rose-400" : "border-slate-200 hover:border-emerald-300"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{j.jobNumber}</span>
                  <StatusBadge status={j.status} lang="de" />
                </div>
                <div className="mt-1 text-sm text-slate-600">{jobTypeLabelDe(j.type)} · {j.building.street}, {j.building.city}</div>
                {rework && (
                  <div className="mt-1 text-xs font-medium text-rose-700">{deInstaller.reworkPriority}</div>
                )}
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>Termin {dateFmt.format(j.scheduledDate)}</span>
                  <span className={g.canSubmit ? "font-medium text-emerald-700" : ""}>{g.requiredPassing}/{g.requiredTotal} Prüfpunkte</span>
                </div>
              </Link>
            );
          })}
          {open.length === 0 && <EmptyState title={deEmptyStates.noOpenJobs.title} description={deEmptyStates.noOpenJobs.description} />}
        </div>
      </section>

      <section aria-label="Abgeschlossen / in Prüfung">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Abgeschlossen / in Prüfung</h2>
        <div className="space-y-2">
          {done.map((j) => (
            <Link key={j.id} href={`/install/${j.id}`} className="block rounded-xl border border-slate-200 bg-white/60 p-3 text-sm hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-700">{j.jobNumber}</span>
                <StatusBadge status={j.status} lang="de" />
              </div>
              <div className="text-xs text-slate-500">{jobTypeLabelDe(j.type)} · {j.building.city}</div>
            </Link>
          ))}
          {done.length === 0 && <EmptyState title={deEmptyStates.noCompletedJobs.title} description={deEmptyStates.noCompletedJobs.description} />}
        </div>
      </section>

      {/* Pagination */}
      {total > JOBS_PER_PAGE && (
        <nav className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm" aria-label="Seitennavigation">
          <div className="text-slate-500">
            Seite {pageNum} · {total} Aufträge
          </div>
          <div className="flex gap-2">
            {pageNum > 1 && (
              <Link
                href={`?page=${pageNum - 1}`}
                className="inline-flex min-h-11 items-center rounded bg-slate-100 px-4 py-2 hover:bg-slate-200"
              >
                ← Zurück
              </Link>
            )}
            {pageNum * JOBS_PER_PAGE < total && (
              <Link
                href={`?page=${pageNum + 1}`}
                className="inline-flex min-h-11 items-center rounded bg-slate-100 px-4 py-2 hover:bg-slate-200"
              >
                Weiter →
              </Link>
            )}
          </div>
        </nav>
      )}

      <p className="text-center text-xs text-slate-500">{deInstaller.listHelp}</p>
    </div>
  );
}
