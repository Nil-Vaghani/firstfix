/**
 * German installer-facing copy foundation (Phase A + B).
 *
 * Status/type labels are the single source of truth in
 * `src/lib/enums.ts` (`JobStatusLabels`, `JobTypeLabels`) — this module
 * reuses them via typed helpers with safe fallbacks instead of
 * duplicating translations. `/ops` stays English; nothing here is
 * imported by ops components.
 *
 * Pass/fail semantics always come from `src/lib/domain.ts`
 * (`checkPasses`); this module only provides German wording.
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

/** Shared installer actions (German). */
export const deActions = {
  back: "Zurück",
  cancel: "Abbrechen",
  retry: "Erneut versuchen",
  reload: "Seite neu laden",
  save: "Speichern",
  removePhoto: "Foto entfernen",
  takePhoto: "Foto machen",
  chooseFile: "Datei wählen",
  allJobs: "Alle Aufträge",
} as const;

/** Shared installer empty states (German). */
export const deEmptyStates = {
  noOpenJobs: {
    title: "Keine offenen Aufträge.",
    description: "Neue Aufträge erscheinen hier, sobald sie zugewiesen werden.",
  },
  noCompletedJobs: {
    title: "Noch keine abgeschlossenen Aufträge.",
    description: "Eingereichte Aufträge erscheinen hier zur Nachverfolgung.",
  },
} as const;

/**
 * German hint for a blocking check (installer UI).
 * Mirrors `checkProblem` in `src/lib/domain.ts` but never replaces it:
 * returns null exactly when the domain gate considers the check passing.
 *
 * Photo-upload honesty: a server-side PENDING asset alone never means an
 * upload is running (seed placeholders, interrupted attempts and R2-disabled
 * environments all hydrate as PENDING). "Läuft" is therefore shown only when
 * the caller confirms a real client upload is active; with storage disabled
 * the hint matches the unavailable box instead.
 */
export function checkHintDe(
  c: CheckLike,
  opts?: { storageAvailable?: boolean; uploadActive?: boolean },
): string | null {
  if (checkPasses(c)) return null;
  if (!c.done) return "Noch nicht erledigt";
  if (c.type === "READING") {
    const v = Number(c.valueText);
    if (c.valueText == null || Number.isNaN(v)) return "Kein Messwert eingetragen";
    return `Außerhalb des Sollbereichs (${c.expectedMin}–${c.expectedMax} ${c.unit ?? ""})`;
  }
  if (c.type === "PHOTO") {
    if (!c.photoId && !c.photoData) return "Foto fehlt";
    if (c.photoId && (c.photoStatus === "PENDING" || c.photoStatus === "UPLOADED")) {
      if (opts?.storageAvailable === false) return dePhoto.storageDisabledTitle;
      if (c.photoStatus === "UPLOADED") return "Foto wartet auf Bestätigung";
      return opts?.uploadActive ? "Foto-Upload läuft" : "Foto-Upload ausstehend";
    }
    if (c.photoId && c.photoStatus === "FAILED") return "Foto-Upload fehlgeschlagen";
    return "Foto fehlt";
  }
  if (c.type === "BOOLEAN") return "Nicht bestätigt";
  return "Unvollständig";
}

/**
 * Which photo box PhotoInput renders. Pure derivation of the same inputs the
 * component receives, so the mapping is unit-testable without rendering:
 * - confirmed → preview (status truth, independent of storage)
 * - R2 disabled → unavailable box (never an in-progress implication)
 * - a real client upload in flight → uploading box
 * - stale PENDING/UPLOADED with no active upload → stalled box with retry
 * - FAILED → error box with retry; otherwise the idle upload options.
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

/** Installer list / detail copy (German). */
export const deInstaller = {
  listSubtitle: "Tippen Sie auf einen Auftrag, um ihn vor Ort zu bearbeiten.",
  listHelp:
    "Alle Pflichtprüfungen müssen vor Ort erfüllt sein, bevor ein Auftrag abgeschickt werden kann.",
  profileIncomplete:
    "Benutzerprofil unvollständig. Bitte wenden Sie sich an Ihren Administrator.",
  checksDone: "Prüfpunkte erfüllt",
  openBlockersTitle: "Offene Pflichtpunkte",
  allClearTitle: "Alle Pflichtpunkte erfüllt",
  allClearBody: "Der Auftrag ist bereit zum Abschicken.",
  submitHint:
    "Tippen Sie oben auf einen offenen Punkt, um direkt dorthin zu springen. Erst wenn alle Pflichtpunkte erfüllt sind, lässt sich der Auftrag abschicken — so vermeiden wir Mehrfachanfahrten.",
  detailHelp:
    "Füllen Sie alle Pflichtprüfungen aus. Der Auftrag lässt sich erst dann abschicken.",
  reworkPriority: "Nacharbeit — bitte vorrangig erledigen.",
} as const;

export function formatStillOpen(n: number): string {
  return n === 1 ? "Noch 1 Pflichtpunkt offen" : `Noch ${n} Pflichtpunkte offen`;
}

/** CSRF failure message (German). No diagnostics exposed. */
export const CSRF_ERROR_DE =
  "Anfrage konnte nicht verifiziert werden. Bitte Seite neu laden und erneut versuchen.";

/**
 * Submission failure message (German).
 * The raw server message is logged to the console by the caller and
 * never rendered, so internal details never reach the installer UI.
 */
export function submitErrorDe(): string {
  return "Abschluss blockiert: Es sind noch Pflichtprüfungen offen oder die Anfrage ist fehlgeschlagen. Bitte prüfen Sie die Liste oben und versuchen Sie es erneut.";
}

/** Photo input copy (German). */
export const dePhoto = {
  storageDisabledTitle: "Foto-Upload derzeit nicht verfügbar",
  storageDisabledBody:
    "In dieser Vorschau-Umgebung ist der Foto-Speicher deaktiviert. Kamera und Dateiauswahl sind daher ausgeblendet. Dieser Foto-Prüfpunkt bleibt offen, bis ein Foto hochgeladen werden kann — der Auftrag kann noch nicht abgeschickt werden.",
  confirmedAlt: "Hochgeladenes Foto",
  confirmedNoPreview: "Foto bestätigt (Vorschau derzeit nicht verfügbar).",
  uploading: "Foto wird hochgeladen …",
  uploadStalled:
    "Der Upload dauert länger als erwartet. Bitte warten Sie oder laden Sie die Seite neu.",
  uploadStaleTitle: "Foto-Upload ausstehend",
  uploadStaleBody:
    "Der Upload wurde nicht abgeschlossen. Bitte versuchen Sie es erneut.",
  failedPrefix: "Upload fehlgeschlagen",
  authorizeFailed: "Der Upload konnte nicht gestartet werden. Bitte erneut versuchen.",
  storageFailed:
    "Der Foto-Speicher ist derzeit deaktiviert. Dieser Prüfpunkt bleibt offen, bis ein Upload möglich ist.",
  uploadFailed: "Der Upload ist fehlgeschlagen. Bitte erneut versuchen.",
  confirmFailed: "Das Foto konnte nicht bestätigt werden. Bitte erneut versuchen.",
  captureFailed: "Das Foto konnte nicht aufgenommen werden. Bitte Datei wählen.",
  deleteFailed: "Das Foto konnte nicht entfernt werden. Bitte erneut versuchen.",
  cameraDenied:
    "Kamerazugriff nicht möglich. Bitte Datei wählen oder die Kameraberechtigung erlauben.",
  cameraHint:
    "Für ein Beweisfoto die Kamera erlauben — oder stattdessen eine Datei wählen.",
  cameraNotFound:
    "Keine Kamera gefunden. Bitte eine Bilddatei wählen.",
  cameraUnsupported:
    "Die Kamera steht in diesem Browser nicht zur Verfügung. Bitte eine Bilddatei wählen.",
} as const;

/** Reading input copy (German). */
export const deReading = {
  inputLabel: "Messwert",
  placeholder: "Wert eingeben",
  outOfRange: "Außerhalb des Sollbereichs",
} as const;

export function formatRange(min: number | null, max: number | null, unit: string | null): string | null {
  if (min == null || max == null) return null;
  return `Soll: ${min.toFixed(1)}–${max.toFixed(1)}${unit ? ` ${unit}` : ""}`;
}
