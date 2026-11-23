/**
 * Installer-facing copy foundation (Full English).
 *
 * Status/type labels are the single source of truth in
 * `src/lib/enums.ts` (`JobStatusLabels`, `JobTypeLabels`) — this module
 * reuses them via typed helpers with safe fallbacks instead of
 * duplicating translations.
 *
 * Pass/fail semantics always come from `src/lib/domain.ts`
 * (`checkPasses`).
 */

import {
  JobStatus,
  JobStatusLabels,
  JobType,
  JobTypeLabels,
  type JobStatus as JobStatusType,
  type JobType as JobTypeType,
} from "./enums";
import { checkPasses, type CheckLike } from "./domain";

export function jobStatusLabelDe(status: string): string {
  if (status in JobStatusLabels) {
    return JobStatusLabels[status as JobStatusType];
  }
  return status;
}

export function jobTypeLabelDe(type: string): string {
  if (type in JobTypeLabels) {
    return JobTypeLabels[type as JobTypeType];
  }
  return type;
}

export { JobStatus, JobType };

/** Shared installer actions. */
export const deActions = {
  back: "Back",
  cancel: "Cancel",
  retry: "Try again",
  reload: "Reload page",
  save: "Save",
  removePhoto: "Remove photo",
  takePhoto: "Take photo",
  chooseFile: "Choose file",
  allJobs: "All jobs",
} as const;

/** Shared installer empty states. */
export const deEmptyStates = {
  noOpenJobs: {
    title: "No open jobs.",
    description: "New jobs will appear here as soon as they are assigned.",
  },
  noCompletedJobs: {
    title: "No completed jobs yet.",
    description: "Submitted jobs will appear here for review.",
  },
} as const;

/**
 * Hint for a blocking check (installer UI).
 * Mirrors `checkProblem` in `src/lib/domain.ts` but never replaces it:
 * returns null exactly when the domain gate considers the check passing.
 */
export function checkHintDe(
  c: CheckLike,
  opts?: { storageAvailable?: boolean; uploadActive?: boolean },
): string | null {
  if (checkPasses(c)) return null;
  if (!c.done) return "Not completed yet";
  if (c.type === "READING") {
    const v = Number(c.valueText);
    if (c.valueText == null || Number.isNaN(v)) return "No reading entered";
    return `Out of range (${c.expectedMin}–${c.expectedMax} ${c.unit ?? ""})`;
  }
  if (c.type === "PHOTO") {
    if (!c.photoId && !c.photoData) return "Photo required";
    if (c.photoId && (c.photoStatus === "PENDING" || c.photoStatus === "UPLOADED")) {
      if (opts?.storageAvailable === false) return dePhoto.storageDisabledTitle;
      if (c.photoStatus === "UPLOADED") return "Photo awaiting confirmation";
      return opts?.uploadActive ? "Uploading photo..." : "Photo upload pending";
    }
    if (c.photoId && c.photoStatus === "FAILED") return "Photo upload failed";
    return "Photo required";
  }
  if (c.type === "BOOLEAN") return "Not confirmed";
  return "Incomplete";
}

/**
 * Which photo box PhotoInput renders. Pure derivation of the same inputs the
 * component receives:
 * - confirmed → preview
 * - R2 disabled → unavailable box
 * - a real client upload in flight → uploading box
 * - stale PENDING/UPLOADED with no active upload → stalled box with retry
 * - FAILED → error box with retry; otherwise idle upload options.
 */
export function photoDisplayState(args: {
  photoStatus: "PENDING" | "UPLOADED" | "CONFIRMED" | "FAILED" | null;
  uploading: boolean;
  storageAvailable: boolean;
}): "confirmed" | "disabled" | "uploading" | "stalled" | "failed" | "idle" {
  if (args.photoStatus === "CONFIRMED") return "confirmed";
  if (!args.storageAvailable) return "disabled";
  if (args.uploading) return "uploading";
  if (args.photoStatus === "PENDING" || args.photoStatus === "UPLOADED") return "stalled";
  if (args.photoStatus === "FAILED") return "failed";
  return "idle";
}

/** Installer list / detail copy. */
export const deInstaller = {
  listSubtitle: "Tap a job to work on it on-site.",
  listHelp:
    "All required checks must be completed before a job can be submitted.",
  profileIncomplete:
    "User profile incomplete. Please contact your administrator.",
  checksDone: "Checks completed",
  openBlockersTitle: "Open required items",
  allClearTitle: "All required checks completed",
  allClearBody: "The job is ready to submit.",
  submitHint:
    "Tap an open item above to jump directly to it. Only when all required checks pass can the job be submitted — preventing repeat site visits.",
  detailHelp:
    "Complete all required checks. The job can only be submitted once all checks pass.",
  reworkPriority: "Rework required — please prioritize this job.",
} as const;

export function formatStillOpen(n: number): string {
  return n === 1 ? "1 required item still open" : `${n} required items still open`;
}

/** CSRF failure message. */
export const CSRF_ERROR_DE =
  "Request could not be verified. Please reload the page and try again.";

/**
 * Submission failure message.
 */
export function submitErrorDe(): string {
  return "Submission blocked: There are still required checks open or the request failed. Please check the list above and try again.";
}

/** Photo input copy. */
export const dePhoto = {
  storageDisabledTitle: "Photo storage currently unavailable",
  storageDisabledBody:
    "In this preview environment, photo storage is disabled. Camera and file upload are therefore hidden. This photo check remains open until photo storage is configured — the job cannot be submitted yet.",
  confirmedAlt: "Uploaded photo",
  confirmedNoPreview: "Photo confirmed (preview currently unavailable).",
  uploading: "Uploading photo …",
  uploadStalled:
    "Upload is taking longer than expected. Please wait or reload the page.",
  uploadStaleTitle: "Photo upload pending",
  uploadStaleBody:
    "The upload did not complete. Please try again.",
  failedPrefix: "Upload failed",
  authorizeFailed: "Could not initiate upload. Please try again.",
  storageFailed:
    "Photo storage is currently disabled. This check remains open until uploads are enabled.",
  uploadFailed: "Upload failed. Please try again.",
  confirmFailed: "Could not confirm photo. Please try again.",
  captureFailed: "Could not take photo. Please choose a file instead.",
  deleteFailed: "Could not remove photo. Please try again.",
  cameraDenied:
    "Camera access denied. Please choose a file or grant camera permissions.",
  cameraHint:
    "Allow camera access for evidence photos — or choose an existing file instead.",
  cameraNotFound:
    "No camera found. Please select an image file.",
  cameraUnsupported:
    "Camera is not supported in this browser. Please select an image file.",
} as const;

/** Reading input copy. */
export const deReading = {
  inputLabel: "Reading",
  placeholder: "Enter value",
  outOfRange: "Out of range",
} as const;

export function formatRange(min: number | null, max: number | null, unit: string | null): string | null {
  if (min == null || max == null) return null;
  return `Target: ${min.toFixed(1)}–${max.toFixed(1)}${unit ? ` ${unit}` : ""}`;
}
