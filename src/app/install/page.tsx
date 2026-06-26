import Link from "next/link";
import { prisma } from "@/lib/db";
import { gateState, TYPE_LABEL, type CheckLike } from "@/lib/domain";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function InstallerList() {
  const jobs = await prisma.job.findMany({
    include: { checks: true, building: true },
    orderBy: { scheduledDate: "asc" },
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
    </div>
  );
}
