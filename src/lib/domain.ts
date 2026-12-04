// Pure domain logic: the verification gate and the operational metrics.
// Kept free of Prisma/React so it can run on server or client and be reasoned about.

import { JobStatus, CheckType, EDITABLE_JOB_STATUSES } from "./enums";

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
  CLOSED: "bg-slate-100 text-body ring-slate-200",
};

export const TYPE_LABEL: Record<string, string> = {
  SURVEY: "Survey",
  INSTALL: "Installation",
  COMMISSION: "Commissioning",
};

export const EDITABLE_STATUSES: readonly JobStatus[] = EDITABLE_JOB_STATUSES;

export type TemplateCheck = {
  label: string;
  labelDe: string;
  type: CheckType;
  required: boolean;
  unit?: string | null;
  expectedMin?: number | null;
  expectedMax?: number | null;
};

export const DEFAULT_CHECK_TEMPLATES: Record<string, TemplateCheck[]> = {
  SURVEY: [
    { label: "Photo: existing heating system", labelDe: "Foto: Bestandsheizung", type: CheckType.PHOTO, required: true },
    { label: "Photo: meter / connection point", labelDe: "Foto: Zähler / Hausanschluss", type: CheckType.PHOTO, required: true },
    { label: "Boiler room accessible", labelDe: "Heizraum zugänglich", type: CheckType.BOOLEAN, required: true },
    { label: "Flow temperature (existing)", labelDe: "Vorlauftemperatur (Bestand)", type: CheckType.READING, required: true, unit: "°C", expectedMin: 40, expectedMax: 80 },
  ],
  INSTALL: [
    { label: "Photo: heat pump unit installed", labelDe: "Foto: Wärmepumpe installiert", type: CheckType.PHOTO, required: true },
    { label: "Photo: hydraulic connections", labelDe: "Foto: Hydraulische Anschlüsse", type: CheckType.PHOTO, required: true },
    { label: "Photo: electrical connection", labelDe: "Foto: Elektrischer Anschluss", type: CheckType.PHOTO, required: true },
    { label: "Pipework insulated", labelDe: "Rohrleitungen gedämmt", type: CheckType.BOOLEAN, required: true },
    { label: "Condensate drain connected", labelDe: "Kondensatablauf angeschlossen", type: CheckType.BOOLEAN, required: true },
  ],
  COMMISSION: [
    { label: "System pressure", labelDe: "Anlagendruck", type: CheckType.READING, required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0 },
    { label: "Flow temperature", labelDe: "Vorlauftemperatur", type: CheckType.READING, required: true, unit: "°C", expectedMin: 30, expectedMax: 55 },
    { label: "Photo: control unit display", labelDe: "Foto: Reglerdisplay", type: CheckType.PHOTO, required: true },
    { label: "Hydraulic balancing done", labelDe: "Hydraulischer Abgleich erfolgt", type: CheckType.BOOLEAN, required: true },
    { label: "Customer handover signed", labelDe: "Kundenübergabe unterschrieben", type: CheckType.BOOLEAN, required: true },
  ],
};

// Does a single check satisfy its requirement?
export function checkPasses(c: CheckLike): boolean {
  if (!c.done) return false;
  if (c.type === CheckType.BOOLEAN) return c.valueText === "true";
  if (c.type === CheckType.PHOTO) {
    // Photo passes ONLY if it has a confirmed photo asset with a valid R2 object
    // Seed/demo placeholders (seed://) are NEVER valid for production verification
    if (c.photoId && c.photoStatus === "CONFIRMED") return true;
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
export const REWORK_COST_USD = 280; // loaded cost ($) of a repeat callback visit
export const COST_PER_REVISIT_USD = REWORK_COST_USD;
export const REWORK_COST_EUR = REWORK_COST_USD;
export const COST_PER_REVISIT_EUR = REWORK_COST_USD;

export function computeReworkCostUsd(
  reworkVisits: number | null | undefined,
  costPerVisit: number | null | undefined = REWORK_COST_USD,
): number {
  if (typeof reworkVisits !== "number" || !Number.isFinite(reworkVisits) || reworkVisits <= 0) {
    return 0;
  }
  if (typeof costPerVisit !== "number" || !Number.isFinite(costPerVisit) || costPerVisit <= 0) {
    return 0;
  }
  return Math.round(reworkVisits * costPerVisit);
}

export type Metrics = {
  finishedJobs: number;
  firstTimeFix: number;
  firstTimeFixRate: number; // 0..1
  reworkVisits: number;
  awaitingReview: number;
  reworkOpen: number;
  estReworkCostUsd: number;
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
  const estCost = reworkVisits * REWORK_COST_USD;
  return {
    finishedJobs: finished.length,
    firstTimeFix: ftf,
    firstTimeFixRate: finished.length ? ftf / finished.length : 0,
    reworkVisits,
    awaitingReview: jobs.filter((j) => j.status === JobStatus.SUBMITTED).length,
    reworkOpen: jobs.filter((j) => j.status === JobStatus.REWORK).length,
    estReworkCostUsd: estCost,
    estReworkCostEur: estCost,
    reworkCostPer1000Units: Math.round(reworkPerFinished * 1000 * REWORK_COST_USD),
  };
}

// The single most actionable insight: which subcontractor drives the most rework cost,
// and what share of the total it is. Returns null if there's no rework to flag.
export type ReworkDriver = {
  subcontractorId: string;
  reworkVisits: number;
  costUsd: number;
  costEur: number;
  costShare: number; // 0..1 of total rework cost
  firstTimeFixRate: number;
};

export function topReworkDriverFromScorecards(cards: Scorecard[]): ReworkDriver | null {
  const totalCost = cards.reduce((s, c) => s + c.reworkVisits * REWORK_COST_USD, 0);
  if (totalCost === 0) return null;
  const worst = cards
    .filter((c) => c.reworkVisits > 0)
    .sort((a, b) => b.reworkVisits - a.reworkVisits)[0];
  if (!worst) return null;
  const costUsd = worst.reworkVisits * REWORK_COST_USD;
  return {
    subcontractorId: worst.subcontractorId,
    reworkVisits: worst.reworkVisits,
    costUsd,
    costEur: costUsd,
    costShare: costUsd / totalCost,
    firstTimeFixRate: worst.firstTimeFixRate,
  };
}

export function topReworkDriver(jobs: JobLike[]): ReworkDriver | null {
  return topReworkDriverFromScorecards(scorecards(jobs));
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

export const fmtPct = (x: number) => `${Math.round((Number.isFinite(x) ? x : 0) * 100)}%`;
export const fmtUsd = (x: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
    Number.isFinite(x) ? x : 0,
  );
export const fmtEur = fmtUsd; // Formats in USD ($) for international consistency

const DATE_FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
export const fmtDate = (d: Date | string): string => DATE_FMT.format(typeof d === "string" ? new Date(d) : d);

const DATETIME_FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
export const fmtDateTime = (d: Date | string): string =>
  DATETIME_FMT.format(typeof d === "string" ? new Date(d) : d);

const CITY_STATE: Record<string, string> = {
  Austin: "TX",
  Denver: "CO",
  Boston: "MA",
  Seattle: "WA",
};

export function formatCityStateZip(city: string, postalCode: string): string {
  const st = CITY_STATE[city];
  return st ? `${city}, ${st} ${postalCode}` : `${postalCode} ${city}`;
}

export function buildCertificateStatement(params: {
  checks: CheckLike[];
  status: string;
  recordedDate: Date | string;
  installerName: string;
  verifierName: string;
  verifiedAt: Date | string;
}): string | null {
  if (params.status !== JobStatus.VERIFIED && params.status !== JobStatus.CLOSED) {
    return null;
  }
  if (!gateState(params.checks).canSubmit) {
    return null;
  }
  const recorded = fmtDate(params.recordedDate);
  const verified = fmtDateTime(params.verifiedAt);
  return `The checks listed above were recorded as passed for this job on ${recorded} by ${params.installerName}. Verified by ${params.verifierName} on ${verified}.`;
}

export function formatHeatingType(heatingType: string | null | undefined): string {
  if (!heatingType) return "Not specified";
  const map: Record<string, string> = {
    "Ölheizung (Bestand)": "Oil heating (existing)",
    "Gasheizung (Bestand)": "Gas heating (existing)",
    "Fernwärme (Bestand)": "District heating (existing)",
    "Wärmepumpe": "Heat pump",
    "Pelletheizung": "Pellet heating",
  };
  return map[heatingType] || heatingType;
}

export function formatReworkReason(reason: string | null | undefined): string | null {
  if (!reason) return null;
  const translations: Record<string, string> = {
    "Kondensatablauf fehlte, Dämmung unvollständig": "Condensate drain was missing, pipe insulation incomplete",
    "Anlagendruck zu niedrig bei Erstanfahrt": "System pressure too low during initial visit",
    "Vorlauftemperatur außerhalb des Sollbereichs; Reglerfoto unscharf": "Flow temperature outside target range; controller photo blurry",
    "Hydraulischer Abgleich nicht dokumentiert": "Hydraulic balancing not documented",
  };
  if (translations[reason]) return translations[reason];
  if (reason.startsWith("Nacharbeit: ")) {
    const core = reason.slice("Nacharbeit: ".length).trim();
    return `Rework: ${translations[core] || core}`;
  }
  return reason;
}

export function formatVisitReason(reason: string | null | undefined): string {
  if (!reason) return "Site visit";
  const map: Record<string, string> = {
    "Erstanfahrt": "Initial site visit",
    "Nacharbeit: Kondensatablauf nachrüsten": "Rework: Retrofit condensate drain",
    "Nacharbeit: Dämmung ergänzen": "Rework: Complete pipe insulation",
    "Nacharbeit: Druck einstellen": "Rework: Adjust system pressure",
    "Nacharbeit: Abgleich dokumentieren": "Rework: Document hydraulic balancing",
  };
  if (map[reason]) return map[reason];
  if (reason.startsWith("Nacharbeit: ")) {
    const core = reason.slice("Nacharbeit: ".length).trim();
    return `Rework: ${core}`;
  }
  return reason;
}

export function formatCheckLabel(c: { label?: string | null; labelDe?: string | null }): string {
  if (c.label && c.label.trim()) return c.label;
  if (!c.labelDe) return "Verification check";
  const deToEn: Record<string, string> = {
    "Foto: Bestandsheizung": "Photo: existing heating system",
    "Foto: Zähler / Hausanschluss": "Photo: meter / connection point",
    "Heizraum zugänglich": "Boiler room accessible",
    "Vorlauftemperatur (Bestand)": "Flow temperature (existing)",
    "Foto: Wärmepumpe installiert": "Photo: heat pump unit installed",
    "Foto: Hydraulische Anschlüsse": "Photo: hydraulic connections",
    "Foto: Elektrischer Anschluss": "Photo: electrical connection",
    "Rohrleitungen gedämmt": "Pipework insulated",
    "Kondensatablauf angeschlossen": "Condensate drain connected",
    "Anlagendruck": "System pressure",
    "Vorlauftemperatur": "Flow temperature",
    "Foto: Reglerdisplay": "Photo: control unit display",
    "Hydraulischer Abgleich erfolgt": "Hydraulic balancing done",
    "Kundenübergabe unterschrieben": "Customer handover signed",
    "Foto": "Photo proof",
    "Prüfpunkt": "Verification check",
  };
  return deToEn[c.labelDe] || c.labelDe;
}

