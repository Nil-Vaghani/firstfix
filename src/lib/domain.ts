// Pure domain logic: the verification gate and the operational metrics.
// Kept free of Prisma/React so it can run on server or client and be reasoned about.

import { JobStatus, JobType, CheckType, EDITABLE_JOB_STATUSES } from "./enums";

export type PhotoStatus = "PENDING" | "UPLOADED" | "CONFIRMED" | "FAILED";

export type CheckLike = {
  id: string;
  label: string;
  labelDe: string;
  type: string; // PHOTO | READING | BOOLEAN
  required: boolean;
  unit: string | null;
  expectedMin: number | null;
  expectedMax: number | null;
  valueText: string | null;
  // Legacy field for placeholder/demo data
  photoData: string | null;
  // New: photo asset reference and status
  photoId: string | null;
  photoStatus: PhotoStatus | null;
  photoViewUrl: string | null;
  done: boolean;
  order: number;
};

export type VisitLike = { id: string; date: Date; reason: string };

export type JobLike = {
  id: string;
  jobNumber: string;
  type: string;
  status: string;
  checks: CheckLike[];
  visits: VisitLike[];
  subcontractorId: string;
};

export const STATUS_LABEL: Record<string, string> = {
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Awaiting review",
  REWORK: "Rework required",
  VERIFIED: "Verified",
  CLOSED: "Closed",
};

export const STATUS_TONE: Record<string, string> = {
  ASSIGNED: "bg-slate-100 text-slate-700 ring-slate-200",
  IN_PROGRESS: "bg-sky-100 text-sky-700 ring-sky-200",
  SUBMITTED: "bg-amber-100 text-amber-800 ring-amber-200",
  REWORK: "bg-rose-100 text-rose-700 ring-rose-200",
  VERIFIED: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  CLOSED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export const TYPE_LABEL: Record<string, string> = {
  SURVEY: "Survey",
  INSTALL: "Installation",
  COMMISSION: "Commissioning",
};

export const EDITABLE_STATUSES: readonly JobStatus[] = EDITABLE_JOB_STATUSES;

// Does a single check satisfy its requirement?
export function checkPasses(c: CheckLike): boolean {
  if (!c.done) return false;
  if (c.type === CheckType.BOOLEAN) return c.valueText === "true";
  if (c.type === CheckType.PHOTO) {
    // Photo passes only if it has a confirmed photo asset
    // Legacy fallback for seed/demo data: photoData with seed:// placeholder
    if (c.photoId && c.photoStatus === "CONFIRMED") return true;
    if (!c.photoId && c.photoData?.startsWith("seed://") && c.done) return true;
    return false;
  }
  if (c.type === CheckType.READING) {
    const v = Number(c.valueText);
    if (c.valueText == null || Number.isNaN(v)) return false;
    if (c.expectedMin != null && v < c.expectedMin) return false;
    if (c.expectedMax != null && v > c.expectedMax) return false;
    return true;
  }
  return c.done;
}

// Why a check is blocking submission (used for installer hints).
export function checkProblem(c: CheckLike): string | null {
  if (checkPasses(c)) return null;
  if (!c.done) return "Not completed";
  if (c.type === CheckType.READING) {
    const v = Number(c.valueText);
    if (c.valueText == null || Number.isNaN(v)) return "No reading entered";
    return `Out of range (${c.expectedMin}–${c.expectedMax} ${c.unit ?? ""})`;
  }
  if (c.type === CheckType.PHOTO) {
    if (!c.photoId && !c.photoData) return "Photo missing";
    if (c.photoId && c.photoStatus === "PENDING") return "Photo upload pending";
    if (c.photoId && c.photoStatus === "FAILED") return "Photo upload failed";
    if (c.photoId && c.photoStatus === "UPLOADED") return "Photo awaiting confirmation";
    return "Photo missing";
  }
  if (c.type === CheckType.BOOLEAN) return "Not confirmed";
  return "Incomplete";
}

export type GateState = {
  requiredTotal: number;
  requiredPassing: number;
  blocking: CheckLike[];
  canSubmit: boolean;
};

export function gateState(checks: CheckLike[]): GateState {
  const required = checks.filter((c) => c.required);
  const blocking = required.filter((c) => !checkPasses(c));
  return {
    requiredTotal: required.length,
    requiredPassing: required.length - blocking.length,
    blocking,
    canSubmit: blocking.length === 0 && required.length > 0,
  };
}

// ---- Operational metrics --------------------------------------------------
const COUNTED = [JobStatus.VERIFIED, JobStatus.CLOSED]; // jobs that reached a finished state
const COST_PER_REVISIT_EUR = 280; // illustrative loaded cost of a Mehrfachanfahrt

export type Metrics = {
  finishedJobs: number;
  firstTimeFix: number;
  firstTimeFixRate: number; // 0..1
  reworkVisits: number;
  awaitingReview: number;
  reworkOpen: number;
  estReworkCostEur: number;
  reworkCostPer1000Units: number; // projection at the current rework rate
};

export function metrics(jobs: JobLike[]): Metrics {
  const finished = jobs.filter((j) => (COUNTED as string[]).includes(j.status));
  const ftf = finished.filter((j) => j.visits.length <= 1).length;
  const reworkVisits = jobs.reduce(
    (sum, j) => sum + Math.max(0, j.visits.length - 1),
    0,
  );
  // Avoidable return visits per finished job, projected to a 1,000-unit rollout.
  const reworkPerFinished = finished.length ? reworkVisits / finished.length : 0;
  return {
    finishedJobs: finished.length,
    firstTimeFix: ftf,
    firstTimeFixRate: finished.length ? ftf / finished.length : 0,
    reworkVisits,
    awaitingReview: jobs.filter((j) => j.status === JobStatus.SUBMITTED).length,
    reworkOpen: jobs.filter((j) => j.status === JobStatus.REWORK).length,
    estReworkCostEur: reworkVisits * COST_PER_REVISIT_EUR,
    reworkCostPer1000Units: Math.round(reworkPerFinished * 1000 * COST_PER_REVISIT_EUR),
  };
}

// The single most actionable insight: which subcontractor drives the most rework cost,
// and what share of the total it is. Returns null if there's no rework to flag.
export type ReworkDriver = {
  subcontractorId: string;
  reworkVisits: number;
  costEur: number;
  costShare: number; // 0..1 of total rework cost
  firstTimeFixRate: number;
};

export function topReworkDriver(jobs: JobLike[]): ReworkDriver | null {
  const cards = scorecards(jobs);
  const totalCost = cards.reduce((s, c) => s + c.reworkVisits * COST_PER_REVISIT_EUR, 0);
  if (totalCost === 0) return null;
  const worst = cards
    .filter((c) => c.reworkVisits > 0)
    .sort((a, b) => b.reworkVisits - a.reworkVisits)[0];
  if (!worst) return null;
  const costEur = worst.reworkVisits * COST_PER_REVISIT_EUR;
  return {
    subcontractorId: worst.subcontractorId,
    reworkVisits: worst.reworkVisits,
    costEur,
    costShare: costEur / totalCost,
    firstTimeFixRate: worst.firstTimeFixRate,
  };
}

export type Scorecard = {
  subcontractorId: string;
  finished: number;
  firstTimeFixRate: number;
  reworkVisits: number;
  totalJobs: number;
};

export function scorecards(jobs: JobLike[]): Scorecard[] {
  const bySub = new Map<string, JobLike[]>();
  for (const j of jobs) {
    if (!bySub.has(j.subcontractorId)) bySub.set(j.subcontractorId, []);
    bySub.get(j.subcontractorId)!.push(j);
  }
  return [...bySub.entries()].map(([subcontractorId, js]) => {
    const m = metrics(js);
    return {
      subcontractorId,
      finished: m.finishedJobs,
      firstTimeFixRate: m.firstTimeFixRate,
      reworkVisits: m.reworkVisits,
      totalJobs: js.length,
    };
  });
}

export const fmtPct = (x: number) => `${Math.round(x * 100)}%`;
export const fmtEur = (x: number) =>
  new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(x);