"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCheck, submitJob } from "@/app/actions";
import { gateState, checkPasses, checkProblem, type CheckLike } from "@/lib/domain";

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

  function persist(id: string, patch: { done?: boolean; valueText?: string | null; photoData?: string | null }) {
    start(async () => {
      await updateCheck(id, patch);
    });
  }

  function onReading(c: CheckLike, raw: string) {
    const value = raw === "" ? null : raw;
    patchLocal(c.id, { valueText: value, done: value != null });
    persist(c.id, { valueText: value, done: value != null });
  }

  function onToggle(c: CheckLike) {
    const next = c.valueText === "true" ? "false" : "true";
    patchLocal(c.id, { valueText: next, done: true });
    persist(c.id, { valueText: next, done: true });
  }

  function onPhoto(c: CheckLike) {
    const has = !!c.photoData;
    const value = has ? null : `cam://${Date.now()}`;
    patchLocal(c.id, { photoData: value, done: !has });
    persist(c.id, { photoData: value, done: !has });
  }

  function onSubmit() {
    setSubmitMsg(null);
    start(async () => {
      const res = await submitJob(jobId);
      if (res?.ok) {
        router.refresh();
      } else {
        setSubmitMsg(res?.error ?? "Submission blocked.");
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
                {c.type === "READING" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      disabled={locked}
                      defaultValue={c.valueText ?? ""}
                      onChange={(e) => onReading(c, e.target.value)}
                      placeholder="Messwert"
                      className="w-32 rounded-md border border-slate-300 p-2 text-sm"
                    />
                    <span className="text-sm text-slate-500">{c.unit}</span>
                    <span className="text-xs text-slate-400">Soll: {c.expectedMin}–{c.expectedMax}</span>
                  </div>
                )}
                {c.type === "PHOTO" && (
                  <button
                    disabled={locked}
                    onClick={() => onPhoto(c)}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium ${c.photoData ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"} disabled:opacity-50`}
                  >
                    {c.photoData ? "📷 Foto aufgenommen — entfernen" : "📷 Foto aufnehmen"}
                  </button>
                )}
                {c.type === "BOOLEAN" && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" disabled={locked} checked={c.valueText === "true"} onChange={() => onToggle(c)} className="h-4 w-4" />
                    Bestätigt
                  </label>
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
