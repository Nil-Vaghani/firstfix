"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { CheckCircle2, AlertCircle, Cloud, Save, Check, ShieldCheck, X, Lock } from "lucide-react";
import { updateCheck, submitJob } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { gateState, checkPasses, formatCheckLabel, type CheckLike, PhotoStatus } from "@/lib/domain";
import { CheckType } from "@/lib/enums";
import {
  checkHintDe,
  deInstaller,
  dePhoto,
  formatStillOpen,
  submitErrorDe,
  CSRF_ERROR_DE,
} from "@/lib/de";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ReadingInput } from "./CheckInputs/ReadingInput";
import { PhotoInput } from "./CheckInputs/PhotoInput";
import { BooleanInput } from "./CheckInputs/BooleanInput";

type Props = {
  jobId: string;
  initialChecks: CheckLike[];
  locked: boolean;
  /** False when photo storage (R2) is unavailable: photo uploads are hidden. */
  storageAvailable: boolean;
};

export function InstallerJob({ jobId, initialChecks, locked, storageAvailable }: Props) {
  const router = useRouter();
  const [checks, setChecks] = useState<CheckLike[]>(() => {
    if (typeof window === "undefined" || locked) return initialChecks;
    try {
      const saved = localStorage.getItem(`firstfix_draft_${jobId}`);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, Partial<CheckLike>>;
        return initialChecks.map((c) => {
          const draft = parsed[c.id];
          return draft ? { ...c, ...draft } : c;
        });
      }
    } catch {
      // Ignore storage errors
    }
    return initialChecks;
  });
  const [submitting, startSubmit] = useTransition();
  const [submitted, setSubmitted] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "offline">("idle");
  const [restoredDraft, setRestoredDraft] = useState<boolean>(() => {
    if (typeof window === "undefined" || locked) return false;
    try {
      const saved = localStorage.getItem(`firstfix_draft_${jobId}`);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, Partial<CheckLike>>;
        return Object.keys(parsed).length > 0;
      }
    } catch {
      // Ignore
    }
    return false;
  });
  // Checks with a real client upload currently in flight (reported by
  // PhotoInput). Server-hydrated PENDING alone never implies activity.
  const [activeUploads, setActiveUploads] = useState<ReadonlySet<string>>(new Set());

  // AutoAnimate hooks for fluid list micro-interactions
  const [checklistRef] = useAutoAnimate<HTMLUListElement>();
  const [blockersRef] = useAutoAnimate<HTMLUListElement>();

  const gate = gateState(checks);
  const pct = gate.requiredTotal ? (gate.requiredPassing / gate.requiredTotal) * 100 : 0;
  const gatePhase: "locked" | "unlocked" | "submitting" | "submitted" = submitting
    ? "submitting"
    : submitted
      ? "submitted"
      : gate.canSubmit
        ? "unlocked"
        : "locked";

  function patchLocal(id: string, patch: Partial<CheckLike>) {
    setChecks((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  async function persist(id: string, patch: { done?: boolean; valueText?: string | null; photoData?: string | null; photoId?: string | null }) {
    // Save to device draft immediately for offline resilience
    try {
      const key = `firstfix_draft_${jobId}`;
      const existing = localStorage.getItem(key);
      const draft = existing ? JSON.parse(existing) : {};
      draft[id] = { ...(draft[id] || {}), ...patch };
      localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }

    setSyncStatus("saving");
    try {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setSyncStatus("offline");
        return;
      }
      const res = await updateCheck(id, patch, csrfToken);
      if (res && !res.success) {
        setSyncStatus("offline");
      } else {
        setSyncStatus("saved");
        setTimeout(() => setSyncStatus("idle"), 2500);
      }
    } catch {
      setSyncStatus("offline");
    }
  }

  function onReading(c: CheckLike, raw: string) {
    const value = raw === "" ? null : raw;
    patchLocal(c.id, { valueText: value, done: value != null });
    persist(c.id, { valueText: value, done: value != null });
  }

  function onBoolean(c: CheckLike, checked: boolean) {
    const value = checked ? "true" : "false";
    patchLocal(c.id, { valueText: value, done: checked });
    persist(c.id, { valueText: value, done: checked });
  }

  function onPhoto(c: CheckLike, data: { photoId?: string | null; photoStatus?: "PENDING" | "UPLOADED" | "CONFIRMED" | "FAILED" | null; photoViewUrl?: string | null }) {
    patchLocal(c.id, { ...data, done: data.photoStatus === "CONFIRMED" });
    persist(c.id, { photoId: data.photoId, done: data.photoStatus === "CONFIRMED" });
  }

  function onUploadActiveChange(checkId: string, active: boolean) {
    setActiveUploads((prev) => {
      if (active === prev.has(checkId)) return prev;
      const next = new Set(prev);
      if (active) next.add(checkId);
      else next.delete(checkId);
      return next;
    });
  }

  function hintFor(c: CheckLike): string | null {
    return checkHintDe(c, { storageAvailable, uploadActive: activeUploads.has(c.id) });
  }

  function onSubmit() {
    setSubmitMsg(null);
    startSubmit(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setSubmitMsg(CSRF_ERROR_DE);
        return;
      }
      const res = await submitJob(jobId, csrfToken);
      if (res.success) {
        setSubmitted(true);
        try {
          localStorage.removeItem(`firstfix_draft_${jobId}`);
        } catch {
          // Ignore storage removal errors
        }
        router.refresh();
      } else {
        // Raw server message stays in the console; the UI shows German copy.
        console.error("Job submission blocked:", res.message);
        setSubmitMsg(submitErrorDe());
      }
    });
  }

  function scrollToCheck(id: string) {
    const el = document.getElementById(`check-${id}`);
    if (el) {
      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }
  }

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-6">
      {/* Sidebar: transparent on mobile (children keep single-column order
          via flex `order`), a sticky aside on desktop. */}
      <div className="contents min-w-0 lg:col-start-2 lg:row-start-1 lg:block lg:space-y-4 lg:self-start lg:sticky lg:top-4">
      {restoredDraft && !locked && (
        <div className="order-0 rounded-xl border border-info-border bg-info-bg p-3 text-sm text-info-text flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Save className="h-4 w-4 text-info-text shrink-0" aria-hidden="true" />
            <span>Unsubmitted draft restored from your device.</span>
          </div>
          <button
            type="button"
            onClick={() => setRestoredDraft(false)}
            aria-label="Dismiss draft notification"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-info-text hover:bg-sky-100 font-bold cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {!locked && (
        <Card
          padding="sm"
          className={`order-1 ${gate.canSubmit ? "border-emerald-300 bg-emerald-50/70" : "border-amber-300/90 bg-amber-50/50"}`}
        >
          {gate.blocking.length > 0 ? (
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-bold text-amber-900" aria-hidden="true">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-900" />
                </span>
                <h2 className="text-sm font-bold text-ink whitespace-nowrap">
                  {deInstaller.openBlockersTitle} ({gate.blocking.length})
                </h2>
              </div>
              <ul ref={blockersRef} className="mt-2.5 space-y-1.5">
                {gate.blocking.map((c) => {
                  const hint = hintFor(c);
                  const isOutOfRange =
                    Boolean(hint?.startsWith("Out of range")) || hint === "Photo upload failed";
                  const todoLabel = hint?.startsWith("Out of range")
                    ? "Out of range"
                    : hint === "Not completed yet" || hint === dePhoto.storageDisabledTitle
                      ? "Open"
                      : hint;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => scrollToCheck(c.id)}
                        className={`flex w-full min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-[border-color,background-color,transform] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer ${
                          isOutOfRange
                            ? "border-danger-border bg-danger-bg hover:border-rose-400"
                            : "border-amber-200 bg-white hover:border-amber-400 hover:bg-amber-50/30"
                        }`}
                      >
                        <span className="font-medium text-ink">{formatCheckLabel(c)}</span>
                        <span
                          className={`shrink-0 whitespace-nowrap text-right text-sm font-medium ${
                            isOutOfRange ? "text-rework-rose" : "text-review-amber"
                          }`}
                        >
                          {todoLabel}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 p-1">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-200 text-pass-green" aria-hidden="true">
                <ShieldCheck className="h-4 w-4 text-pass-green" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-pass-green">{deInstaller.allClearTitle}</h2>
                <p className="mt-0.5 text-sm text-pass-green">{deInstaller.allClearBody}</p>
              </div>
            </div>
          )}
        </Card>
      )}

      {!locked && (
        // Normal flow below lg: this panel must never float over the checks
        // while scrolling (its in-flow position is after all checks). The
        // explicit `static` below lg guards against any sticky-bottom
        // regression; on lg the aside itself is sticky, so this stays static.
        <Card className="order-3 static border-border-hairline p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Real-time Cloud Sync State */}
          <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
            <span className="font-medium text-body">Cloud Sync:</span>
            {syncStatus === "saving" && (
              <span className="inline-flex items-center gap-1.5 text-review-amber font-medium">
                <Cloud className="h-4 w-4 text-review-amber" aria-hidden="true" />
                Saving…
              </span>
            )}
            {syncStatus === "saved" && (
              <span className="inline-flex items-center gap-1 text-pass-green font-semibold">
                <Check className="h-4 w-4 text-pass-green" aria-hidden="true" /> Synced
              </span>
            )}
            {syncStatus === "offline" && (
              <span className="inline-flex items-center gap-1 text-review-amber font-semibold" title="Changes stored in local device memory">
                <Save className="h-4 w-4 text-review-amber" aria-hidden="true" /> Saved locally (draft)
              </span>
            )}
            {syncStatus === "idle" && (
              <span className="text-body">Up to date</span>
            )}
          </div>

          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-body">{deInstaller.checksDone}</span>
            <span className={`tabular-nums font-bold ${gate.canSubmit ? "text-pass-green" : "text-ink"}`}>
              {gate.requiredPassing} / {gate.requiredTotal}
            </span>
          </div>
          <div
            className="mb-3 h-2.5 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-label={deInstaller.checksDone}
            aria-valuemin={0}
            aria-valuemax={gate.requiredTotal}
            aria-valuenow={gate.requiredPassing}
          >
            <div
              className={`h-full transition-[width,background-color] duration-200 ${gate.canSubmit ? "bg-pass-green" : "bg-brand-navy"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div data-gate-state={gatePhase}>
            <Button
              size="field"
              className="gate-unlock-target w-full text-base font-semibold"
              disabled={!gate.canSubmit || submitting || submitted}
              onClick={onSubmit}
            >
              <span className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">
                <span className="gate-icon-lock">
                  <Lock className="h-4 w-4" />
                </span>
                <span className="gate-icon-check">
                  <Check className="h-4 w-4" />
                </span>
              </span>
              <span>
                {submitting
                  ? "Submitting …"
                  : submitted
                    ? "Submitted"
                    : gate.canSubmit
                      ? "Complete & submit job"
                      : formatStillOpen(gate.blocking.length)}
              </span>
            </Button>
          </div>
          {submitMsg && <p role="alert" className="mt-2 text-center text-sm font-medium text-rework-rose">{submitMsg}</p>}
          {!gate.canSubmit && (
            <p className="mt-2 text-center text-sm text-body leading-relaxed">
              {deInstaller.submitHint}
            </p>
          )}
        </Card>
      )}
      </div>

      <ul ref={checklistRef} className="order-2 min-w-0 space-y-3 lg:col-start-1 lg:row-start-1">
        {checks.map((c) => {
          const pass = checkPasses(c);
          const hint = hintFor(c);
          const isFailureOrOutOfRange =
            Boolean(hint?.startsWith("Out of range")) || hint === "Photo upload failed";
          const pillLabel = hint?.startsWith("Out of range")
            ? "Out of range"
            : hint === "Not completed yet" || hint === dePhoto.storageDisabledTitle
              ? "Open"
              : hint;
          const statusNode = pass ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-sm font-semibold text-pass-green ring-1 ring-inset ring-success-border" aria-label="Done">
              <CheckCircle2 className="h-4 w-4 text-pass-green" aria-hidden="true" /> Pass
            </span>
          ) : (
            <span
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium ring-1 ring-inset ${
                isFailureOrOutOfRange
                  ? "bg-danger-bg text-rework-rose ring-danger-border"
                  : "bg-warning-bg text-review-amber ring-warning-border"
              }`}
            >
              <AlertCircle
                className={`h-3.5 w-3.5 shrink-0 ${isFailureOrOutOfRange ? "text-rework-rose" : "text-review-amber"}`}
                aria-hidden="true"
              />
              <span>{pillLabel}</span>
            </span>
          );
          return (
            <li
              key={c.id}
              id={`check-${c.id}`}
              tabIndex={-1}
              className={`scroll-mt-24 scroll-mb-6 rounded-2xl border p-5 transition-[border-color] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                pass
                  ? "border-success-border bg-surface"
                  : "border-border-hairline bg-surface"
              }`}
            >
              {c.type === CheckType.BOOLEAN ? (
                <div className="flex items-start justify-end">{statusNode}</div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="text-base font-semibold text-ink tracking-tight">
                    {formatCheckLabel(c)}
                    {c.required && <span className="ml-1.5 text-sm font-medium text-body">· Required</span>}
                  </div>
                  {statusNode}
                </div>
              )}

              <div className="mt-2">
                {c.type === CheckType.READING && (
                  <ReadingInput
                    value={c.valueText}
                    unit={c.unit}
                    min={c.expectedMin}
                    max={c.expectedMax}
                    disabled={locked}
                    onChange={(v) => onReading(c, v)}
                  />
                )}
                {c.type === CheckType.PHOTO && (
                  <PhotoInput
                    photoId={c.photoId}
                    photoStatus={c.photoStatus as PhotoStatus | null}
                    photoViewUrl={c.photoViewUrl}
                    disabled={locked}
                    checkId={c.id}
                    storageAvailable={storageAvailable}
                    onChange={(v) => onPhoto(c, v)}
                    onUploadActiveChange={(active) => onUploadActiveChange(c.id, active)}
                  />
                )}
                {c.type === CheckType.BOOLEAN && (
                  <BooleanInput
                    checked={c.valueText === "true"}
                    label={c.required ? `${formatCheckLabel(c)} · Required` : formatCheckLabel(c)}
                    disabled={locked}
                    onChange={(v) => onBoolean(c, v)}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
