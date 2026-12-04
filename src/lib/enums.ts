/**
 * TypeScript enums for type-safe constants.
 * These replace hardcoded strings throughout the codebase.
 * Using `as const` patterns for zero runtime overhead.
 */

/**
 * Job status flow: ASSIGNED → IN_PROGRESS → SUBMITTED → (VERIFIED | REWORK) → CLOSED
 */
export const JobStatus = {
  ASSIGNED: "ASSIGNED",
  IN_PROGRESS: "IN_PROGRESS",
  SUBMITTED: "SUBMITTED",
  REWORK: "REWORK",
  VERIFIED: "VERIFIED",
  CLOSED: "CLOSED",
} as const;

export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];

/**
 * Job types - the kind of work being done.
 */
export const JobType = {
  SURVEY: "SURVEY",
  INSTALL: "INSTALL",
  COMMISSION: "COMMISSION",
} as const;

export type JobType = (typeof JobType)[keyof typeof JobType];

/**
 * Check input types - what kind of data is being collected.
 */
export const CheckType = {
  READING: "READING",
  PHOTO: "PHOTO",
  BOOLEAN: "BOOLEAN",
} as const;

export type CheckType = (typeof CheckType)[keyof typeof CheckType];

/**
 * Unit types for readings (temperature, pressure, etc).
 */
export const Unit = {
  BAR: "bar",
  CELSIUS: "°C",
  PERCENT: "%",
  PASCALS: "Pa",
  NONE: "",
} as const;

export type Unit = (typeof Unit)[keyof typeof Unit];

/**
 * Statuses that allow job editing/submission.
 * Extracted to a constant so it's used consistently everywhere.
 *
 * Authoritative rule (single source of truth — all UI filters, job
 * mutations and photo routes must reuse this instead of inline literals):
 * an installer works a job while it is ASSIGNED or IN_PROGRESS, and reworks
 * it after ops requests changes (REWORK). SUBMITTED hands the job to ops
 * review and locks installer edits; VERIFIED/CLOSED are terminal.
 * This matches the rework workflow (requestRework → installer edits →
 * resubmit), the installer list partition, and the documented state machine.
 */
export const EDITABLE_JOB_STATUSES = [
  JobStatus.ASSIGNED,
  JobStatus.IN_PROGRESS,
  JobStatus.REWORK,
] as const;

export type EditableJobStatus = (typeof EDITABLE_JOB_STATUSES)[number];

/**
 * English labels for display across the application.
 */
export const JobStatusLabels: Record<JobStatus, string> = {
  [JobStatus.ASSIGNED]: "Assigned",
  [JobStatus.IN_PROGRESS]: "In progress",
  [JobStatus.SUBMITTED]: "Submitted",
  [JobStatus.REWORK]: "Rework needed",
  [JobStatus.VERIFIED]: "Verified",
  [JobStatus.CLOSED]: "Closed",
};

export const JobTypeLabels: Record<JobType, string> = {
  [JobType.SURVEY]: "Survey",
  [JobType.INSTALL]: "Installation",
  [JobType.COMMISSION]: "Commissioning",
};

export const INSTALLER_OR_ABOVE_ROLES = [
  "INSTALLER",
  "OPS",
  "ORG_ADMIN",
  "SUPER_ADMIN",
  "SUBCONTRACTOR_MANAGER",
] as const;

export function hasInstallerOrAboveRole(role: string | null | undefined): boolean {
  return Boolean(role && (INSTALLER_OR_ABOVE_ROLES as readonly string[]).includes(role));
}
