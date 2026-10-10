"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { verifyJob, requestRework } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { Button } from "@/components/ui/Button";

export function OpsJobActions({ jobId, status }: { jobId: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [showRework, setShowRework] = useState(false);
  const reasonId = useId();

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
        <Button
          loading={pending}
          onClick={() => start(async () => { const t = await ensureCsrfToken(); if (t) { await verifyJob(jobId, t); } router.refresh(); })}
        >
          ✓ Verify &amp; close
        </Button>
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => setShowRework((v) => !v)}
          aria-expanded={showRework}
        >
          ✗ Request rework
        </Button>
      </div>

      {showRework && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
          <label htmlFor={reasonId} className="text-xs font-medium text-rose-800">Reason (sent to subcontractor — schedules a return visit)</label>
          <textarea
            id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="e.g. supply temperature outside the target range"
            className="mt-1 w-full rounded-md border border-rose-300 bg-white p-2 text-sm focus:border-rose-500 focus:ring-2 focus:ring-rose-200 focus:outline-none"
          />
          <Button
            variant="danger"
            loading={pending}
            disabled={!reason.trim()}
            onClick={() => start(async () => { const t = await ensureCsrfToken(); if (t) { await requestRework(jobId, reason.trim(), t); } router.refresh(); })}
            className="mt-2"
          >
            Confirm rework &amp; schedule return visit
          </Button>
        </div>
      )}
    </div>
  );
}
