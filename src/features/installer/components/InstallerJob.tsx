"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCheck, submitJob } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { gateState, checkPasses, type CheckLike, PhotoStatus } from "@/lib/domain";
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
  const [checks, setChecks] = useState<CheckLike[]>(initialChecks);
  const [pending, start] = useTransition();
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  // Checks with a real client upload currently in flight (reported by
  // PhotoInput). Server-hydrated PENDING alone never implies activity.
  const [activeUploads, setActiveUploads] = useState<ReadonlySet<string>>(new Set());

  const gate = gateState(checks);
  const pct = gate.requiredTotal ? (gate.requiredPassing / gate.requiredTotal) * 100 : 0;

  function patchLocal(id: string, patch: Partial<CheckLike>) {
    setChecks((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function persist(id: string, patch: { done?: boolean; valueText?: string | null; photoData?: string | null; photoId?: string | null }) {
    start(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) return;
      await updateCheck(id, patch, csrfToken);
    });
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
    start(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setSubmitMsg(CSRF_ERROR_DE);
        return;
      }
      const res = await submitJob(jobId, csrfToken);
      if (res.success) {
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
      {!locked && (
        <Card
          padding="sm"
          className={`order-1 ${gate.canSubmit ? "border-emerald-300 bg-emerald-50/60" : "border-amber-300 bg-amber-50/60"}`}
        >
          {gate.blocking.length > 0 ? (
            <div>
              <h2 className="text-sm font-semibold text-slate-800">
                {deInstaller.openBlockersTitle} ({gate.blocking.length})
              </h2>
              <ul className="mt-2 space-y-1.5">
                {gate.blocking.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => scrollToCheck(c.id)}
                      className="flex w-full min-h-11 items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-left text-sm hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
                    >
                      <span className="font-medium text-slate-800">{c.labelDe}</span>
                      {/* min-w-0 (not shrink-0): long honest hints such as the
                          R2-disabled message must wrap instead of forcing
                          horizontal overflow on narrow viewports. */}
                      <span className="min-w-0 text-right text-xs text-amber-800">{hintFor(c)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div>
              <h2 className="text-sm font-semibold text-emerald-800">{deInstaller.allClearTitle}</h2>
              <p className="mt-0.5 text-sm text-emerald-700">{deInstaller.allClearBody}</p>
            </div>
          )}
        </Card>
      )}

      {!locked && (
        // Normal flow below lg: this panel must never float over the checks
        // while scrolling (its in-flow position is after all checks). The
        // explicit `static` below lg guards against any sticky-bottom
        // regression; on lg the aside itself is sticky, so this stays static.
        <Card className="order-3 static">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-slate-600">{deInstaller.checksDone}</span>
            <span className={gate.canSubmit ? "font-semibold text-emerald-700" : "font-semibold text-slate-700"}>
              {gate.requiredPassing}/{gate.requiredTotal}
            </span>
          </div>
          <div
            className="mb-3 h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label={deInstaller.checksDone}
            aria-valuemin={0}
            aria-valuemax={gate.requiredTotal}
            aria-valuenow={gate.requiredPassing}
          >
            <div className={`h-full ${gate.canSubmit ? "bg-emerald-500" : "bg-amber-400"}`} style={{ width: `${pct}%` }} />
          </div>
          <Button
            size="field"
            className="w-full"
            disabled={!gate.canSubmit || pending}
            onClick={onSubmit}
          >
            {pending ? "Wird gesendet …" : gate.canSubmit ? "Auftrag abschließen & abschicken" : formatStillOpen(gate.blocking.length)}
          </Button>
          {submitMsg && <p role="alert" className="mt-2 text-center text-sm text-rose-700">{submitMsg}</p>}
          {!gate.canSubmit && (
            <p className="mt-2 text-center text-xs text-slate-500">
              {deInstaller.submitHint}
            </p>
          )}
        </Card>
      )}
      </div>

      <ul className="order-2 min-w-0 space-y-3 lg:col-start-1 lg:row-start-1">
        {checks.map((c) => {
          const pass = checkPasses(c);
          const hint = hintFor(c);
          const statusNode = pass ? (
            <span className="shrink-0 text-base text-emerald-700" aria-hidden="true">✓<span className="sr-only">Erledigt</span></span>
          ) : (
            // min-w-0 (not shrink-0): see blocker hint above — long hints wrap.
            <span className="min-w-0 text-right text-xs font-medium text-rose-700">{hint}</span>
          );
          return (
            <li
              key={c.id}
              id={`check-${c.id}`}
              tabIndex={-1}
              className={`scroll-mt-24 scroll-mb-6 rounded-xl border bg-white p-4 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 ${pass ? "border-emerald-200" : "border-slate-200"}`}
            >
              {c.type === CheckType.BOOLEAN ? (
                <div className="flex items-start justify-end">{statusNode}</div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-slate-800">
                    {c.labelDe}
                    {c.required && <span className="ml-1 text-xs font-medium text-slate-500">· Pflicht</span>}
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
                    label={c.required ? `${c.labelDe} · Pflicht` : c.labelDe}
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
