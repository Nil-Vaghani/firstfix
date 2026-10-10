"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCheck, submitJob } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { gateState, checkPasses, checkProblem, type CheckLike, PhotoStatus } from "@/lib/domain";
import { CheckType } from "@/lib/enums";
import { ReadingInput } from "./CheckInputs/ReadingInput";
import { PhotoInput } from "./CheckInputs/PhotoInput";
import { BooleanInput } from "./CheckInputs/BooleanInput";

type Props = {
  jobId: string;
  initialChecks: CheckLike[];
  locked: boolean;
};

export function InstallerJob({ jobId, initialChecks, locked }: Props) {
  const router = useRouter();
  const [checks, setChecks] = useState<CheckLike[]>(initialChecks);
  const [pending, start] = useTransition();
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);

  const gate = gateState(checks);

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

  function onSubmit() {
    setSubmitMsg(null);
    start(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setSubmitMsg("Could not verify request. Please reload and retry.");
        return;
      }
      const res = await submitJob(jobId, csrfToken);
      if (res.success) {
        router.refresh();
      } else {
        setSubmitMsg(res.message ?? "Submission blocked.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {checks.map((c) => {
          const pass = checkPasses(c);
          const problem = checkProblem(c);
          return (
            <li key={c.id} className={`rounded-xl border bg-white p-3 ${pass ? "border-emerald-200" : "border-slate-200"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="font-medium text-slate-800">
                  {c.labelDe}
                  {c.required && <span className="ml-1 text-xs text-slate-400">*</span>}
                </div>
                {pass ? (
                  <span className="shrink-0 text-emerald-600">✓</span>
                ) : (
                  <span className="shrink-0 text-xs text-rose-500">{problem}</span>
                )}
              </div>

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
                    onChange={(v) => onPhoto(c, v)}
                  />
                )}
                {c.type === CheckType.BOOLEAN && (
                  <BooleanInput
                    checked={c.valueText === "true"}
                    label={c.labelDe}
                    disabled={locked}
                    onChange={(v) => onBoolean(c, v)}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {!locked && (
        <div className="sticky bottom-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-slate-600">Prüfpunkte erfüllt</span>
            <span className={gate.canSubmit ? "font-semibold text-emerald-600" : "font-semibold text-slate-700"}>
              {gate.requiredPassing}/{gate.requiredTotal}
            </span>
          </div>
          <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full ${gate.canSubmit ? "bg-emerald-500" : "bg-amber-400"}`} style={{ width: `${gate.requiredTotal ? (gate.requiredPassing / gate.requiredTotal) * 100 : 0}%` }} />
          </div>
          <button
            disabled={!gate.canSubmit || pending}
            onClick={onSubmit}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {gate.canSubmit ? "Auftrag abschließen & abschicken" : `Noch ${gate.blocking.length} Prüfpunkt(e) offen`}
          </button>
          {submitMsg && <p className="mt-2 text-center text-xs text-rose-600">{submitMsg}</p>}
          {!gate.canSubmit && (
            <p className="mt-2 text-center text-xs text-slate-400">
              Abschluss erst möglich, wenn alle Pflichtpunkte erfüllt sind — keine Mehrfachanfahrt.
            </p>
          )}
        </div>
      )}
    </div>
  );
}