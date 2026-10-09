import Link from "next/link";
import { prisma } from "@/lib/db";
import { gateState, TYPE_LABEL, type CheckLike } from "@/lib/domain";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { requireServerInstallerOrAbove, getServerUserId } from "@/lib/server-auth";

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
  await requireServerInstallerOrAbove();

  // Get current user's name for filtering assigned jobs
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });

  if (!user?.name) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          User profile incomplete. Please contact your administrator.
        </div>
      </div>
    );
  }

  // Fetch paginated jobs assigned to this installer within their organization
  const jobs = await prisma.job.findMany({
    where: {
      installerName: user.name,
    },
    include: { checks: true, building: true },
    orderBy: { scheduledDate: "asc" },
    skip: (pageNum - 1) * JOBS_PER_PAGE,
    take: JOBS_PER_PAGE,
  });

  // Get total count for pagination
  const total = await prisma.job.count({
    where: { installerName: user.name },
  });

  const todo = jobs.filter((j) => ["ASSIGNED", "IN_PROGRESS", "REWORK"].includes(j.status));
  const done = jobs.filter((j) => !["ASSIGNED", "IN_PROGRESS", "REWORK"].includes(j.status));
  const dateFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit" });

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="text-xl font-bold">Meine Aufträge</h1>
        <p className="text-sm text-slate-500">Installer view · tap a job to complete it on-site.</p>
      </div>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Offen ({todo.length})</h2>
        <div className="space-y-2">
          {todo.map((j) => {
            const g = gateState(j.checks as unknown as CheckLike[]);
            return (
              <Link key={j.id} href={`/install/${j.id}`} className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-300 hover:bg-emerald-50/30">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{j.jobNumber}</span>
                  <StatusBadge status={j.status} />
                </div>
                <div className="mt-1 text-sm text-slate-600">{TYPE_LABEL[j.type]} · {j.building.street}, {j.building.city}</div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>Termin {dateFmt.format(j.scheduledDate)}</span>
                  <span className={g.canSubmit ? "font-medium text-emerald-600" : ""}>{g.requiredPassing}/{g.requiredTotal} Prüfpunkte</span>
                </div>
              </Link>
            );
          })}
          {todo.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-400">Keine offenen Aufträge.</p>}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Abgeschlossen / in Prüfung</h2>
        <div className="space-y-2">
          {done.map((j) => (
            <Link key={j.id} href={`/install/${j.id}`} className="block rounded-xl border border-slate-200 bg-white/60 p-3 text-sm hover:bg-white">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700">{j.jobNumber}</span>
                <StatusBadge status={j.status} />
              </div>
              <div className="text-xs text-slate-500">{TYPE_LABEL[j.type]} · {j.building.city}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Pagination */}
      {total > JOBS_PER_PAGE && (
        <nav className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm">
          <div className="text-slate-500">
            Seite {pageNum} · {total} Aufträge
          </div>
          <div className="flex gap-2">
            {pageNum > 1 && (
              <Link
                href={`?page=${pageNum - 1}`}
                className="rounded bg-slate-100 px-3 py-1 hover:bg-slate-200"
              >
                ← Zurück
              </Link>
            )}
            {pageNum * JOBS_PER_PAGE < total && (
              <Link
                href={`?page=${pageNum + 1}`}
                className="rounded bg-slate-100 px-3 py-1 hover:bg-slate-200"
              >
                Weiter →
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}