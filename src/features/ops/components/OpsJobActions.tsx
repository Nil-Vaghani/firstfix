"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RotateCcw, AlertCircle } from "lucide-react";
import { verifyJob, requestRework } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { Button } from "@/components/ui/Button";

export function OpsJobActions({ jobId, status }: { jobId: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [confirmVerify, setConfirmVerify] = useState(false);
  const [showRework, setShowRework] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reasonId = useId();

  if (status !== "SUBMITTED") {
    return (
      <p className="text-sm text-body">
        No review action available — this job is <span className="font-semibold text-ink">{status.toLowerCase()}</span>.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg border border-danger-border bg-danger-bg p-3 text-sm font-medium text-rework-rose">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2.5">
        <Button
          loading={pending}
          disabled={confirmVerify}
          className="inline-flex items-center gap-1.5"
          onClick={() => {
            setError(null);
            setShowRework(false);
            setConfirmVerify(true);
          }}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Verify &amp; close</span>
        </Button>
        <Button
          variant="secondary"
          loading={pending}
          className="inline-flex items-center gap-1.5"
          onClick={() => {
            setError(null);
            setConfirmVerify(false);
            setShowRework((v) => !v);
          }}
          aria-expanded={showRework}
        >
          <RotateCcw className="h-4 w-4 text-body" aria-hidden="true" />
          <span>Request rework</span>
        </Button>
      </div>

      {confirmVerify && (
        <div className="rounded-xl border border-success-border bg-success-bg p-3.5 space-y-3">
          <p className="text-sm font-medium text-pass-green">
            Confirm all checks meet requirements and close this job as verified?
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => setConfirmVerify(false)}
            >
              Cancel
            </Button>
            <Button
              loading={pending}
              onClick={() => {
                setError(null);
                start(async () => {
                  const t = await ensureCsrfToken();
                  if (!t) {
                    setError("Security token expired. Please reload and try again.");
                    return;
                  }
                  const res = await verifyJob(jobId, t);
                  if (!res.success) {
                    setError(res.message || "Failed to verify job.");
                  } else {
                    setConfirmVerify(false);
                    router.refresh();
                  }
                });
              }}
            >
              Confirm verify &amp; close
            </Button>
          </div>
        </div>
      )}

      {showRework && (
        <div className="rounded-xl border border-danger-border bg-danger-bg p-3.5 space-y-2.5">
          <label htmlFor={reasonId} className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rework-rose">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rework Reason (sent to subcontractor)</span>
          </label>
          <textarea
            id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="e.g. Supply temperature outside the target range (recorded 58°C, max allowed 55°C)"
            className="w-full rounded-lg border border-danger-border bg-surface p-2.5 text-sm text-ink placeholder:text-muted focus:border-rework-rose focus:ring-2 focus:ring-focus-ring focus:outline-none"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setShowRework(false);
                setReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={pending}
              disabled={!reason.trim()}
              onClick={() => {
                setError(null);
                start(async () => {
                  const t = await ensureCsrfToken();
                  if (!t) {
                    setError("Security token expired. Please reload and try again.");
                    return;
                  }
                  const res = await requestRework(jobId, reason.trim(), t);
                  if (!res.success) {
                    setError(res.message || "Failed to request rework.");
                  } else {
                    setShowRework(false);
                    setReason("");
                    router.refresh();
                  }
                });
              }}
            >
              Confirm rework &amp; schedule return visit
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
