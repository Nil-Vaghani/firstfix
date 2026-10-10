"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { verifyJob, requestRework } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";

export function OpsJobActions({ jobId, status }: { jobId: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [showRework, setShowRework] = useState(false);

  if (status !== "SUBMITTED") {
    return (
      <p className="text-sm text-slate-500">
        No review action available — this job is <span className="font-medium">{status.toLowerCase()}</span>.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          disabled={pending}
          onClick={() => start(async () => { const t = await ensureCsrfToken(); if (t) { await verifyJob(jobId, t); } router.refresh(); })}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          ✓ Verify &amp; close
        </button>
        <button
          disabled={pending}
          onClick={() => setShowRework((v) => !v)}
          className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
        >
          ✗ Request rework
        </button>
      </div>

      {showRework && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
          <label className="text-xs font-medium text-rose-800">Reason (sent to subcontractor — schedules a return visit)</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="z. B. Vorlauftemperatur außerhalb des Sollbereichs"
            className="mt-1 w-full rounded-md border border-rose-300 bg-white p-2 text-sm"
          />
          <button
            disabled={pending || !reason.trim()}
            onClick={() => start(async () => { const t = await ensureCsrfToken(); if (t) { await requestRework(jobId, reason.trim(), t); } router.refresh(); })}
            className="mt-2 rounded-md bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            Confirm rework &amp; schedule return visit
          </button>
        </div>
      )}
    </div>
  );
}
