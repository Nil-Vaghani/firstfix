"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { CheckCircle2, AlertCircle, Cloud, Save, Check, ShieldCheck, X } from "lucide-react";
import { updateCheck, submitJob } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { gateState, checkPasses, formatCheckLabel, type CheckLike, PhotoStatus } from "@/lib/domain";
import { CheckType } from "@/lib/enums";
import {
  checkHintDe,
  deInstaller,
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
        <div className="order-0 rounded-xl border border-sky-300 bg-sky-50 p-3 text-xs text-sky-900 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Save className="h-4 w-4 text-sky-700 shrink-0" aria-hidden="true" />
            <span>Unsubmitted draft restored from your device.</span>
          </div>
          <button
            type="button"
            onClick={() => setRestoredDraft(false)}
            aria-label="Dismiss draft notification"
            className="rounded p-1 text-sky-600 hover:bg-sky-100 font-bold cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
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
                <h2 className="text-sm font-bold text-slate-900">
                  {deInstaller.openBlockersTitle} ({gate.blocking.length})
                </h2>
              </div>
              <ul ref={blockersRef} className="mt-2.5 space-y-1.5">
                {gate.blocking.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => scrollToCheck(c.id)}
                      className="flex w-full min-h-11 items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-left text-sm transition-all hover:border-amber-400 hover:bg-amber-50/30 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 cursor-pointer"
                    >
                      <span className="font-medium text-slate-800">{formatCheckLabel(c)}</span>
                      {/* min-w-0 (not shrink-0): long honest hints such as the
                          R2-disabled message must wrap instead of forcing
                          horizontal overflow on narrow viewports. */}
                      <span className="min-w-0 text-right text-xs font-medium text-amber-800">{hintFor(c)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 p-1">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-200 text-xs font-bold text-emerald-800" aria-hidden="true">
                <ShieldCheck className="h-4 w-4 text-emerald-800" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-emerald-900">{deInstaller.allClearTitle}</h2>
                <p className="mt-0.5 text-xs text-emerald-800">{deInstaller.allClearBody}</p>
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
        <Card className="order-3 static border-slate-200/90 shadow-xs">
          {/* Real-time Cloud Sync State */}
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
            <span className="font-medium text-slate-500">Cloud Sync:</span>
            {syncStatus === "saving" && (
              <span className="inline-flex items-center gap-1.5 text-amber-600 font-medium">
                <Cloud className="h-3.5 w-3.5 text-amber-500 animate-pulse" aria-hidden="true" />
                Saving…
              </span>
            )}
            {syncStatus === "saved" && (
              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> Synced
              </span>
            )}
            {syncStatus === "offline" && (
              <span className="inline-flex items-center gap-1 text-amber-700 font-semibold" title="Changes stored in local device memory">
                <Save className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" /> Saved locally (draft)
              </span>
            )}
            {syncStatus === "idle" && (
              <span className="text-slate-400">Up to date</span>
            )}
          </div>

          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-600">{deInstaller.checksDone}</span>
            <span className={gate.canSubmit ? "font-bold text-emerald-700" : "font-bold text-slate-800"}>
              {gate.requiredPassing} / {gate.requiredTotal}
            </span>
          </div>
          <div
            className="mb-3 h-2.5 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label={deInstaller.checksDone}
            aria-valuemin={0}
            aria-valuemax={gate.requiredTotal}
            aria-valuenow={gate.requiredPassing}
          >
            <div
              className={`h-full transition-all duration-300 ${gate.canSubmit ? "bg-emerald-500" : "bg-amber-400"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <Button
            size="field"
            className="w-full text-base font-semibold"
            disabled={!gate.canSubmit || submitting}
            onClick={onSubmit}
          >
            {submitting ? "Submitting …" : gate.canSubmit ? "Complete & submit job" : formatStillOpen(gate.blocking.length)}
          </Button>
          {submitMsg && <p role="alert" className="mt-2 text-center text-sm font-medium text-rose-700">{submitMsg}</p>}
          {!gate.canSubmit && (
            <p className="mt-2 text-center text-xs text-slate-500 leading-relaxed">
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
          const statusNode = pass ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200" aria-label="Done">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> Pass
            </span>
          ) : (
            // min-w-0 (not shrink-0): see blocker hint above — long hints wrap.
            <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200 text-right">
              <AlertCircle className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
              <span>{hint}</span>
            </span>
          );
          return (
            <li
              key={c.id}
              id={`check-${c.id}`}
              tabIndex={-1}
              className={`interactive-card scroll-mt-24 scroll-mb-6 rounded-2xl border p-5 shadow-[0_1px_3px_0_rgba(15,23,42,0.03)] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 ${
                pass
                  ? "border-emerald-300/80 bg-white ring-1 ring-emerald-500/20 shadow-emerald-500/5"
                  : "border-slate-200/90 bg-white/95"
              }`}
            >
              {c.type === CheckType.BOOLEAN ? (
                <div className="flex items-start justify-end">{statusNode}</div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-900 tracking-tight">
                    {formatCheckLabel(c)}
                    {c.required && <span className="ml-1 text-xs font-medium text-slate-400">· Required</span>}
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
