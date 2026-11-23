"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RotateCcw, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { verifyJob, requestRework } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { Button } from "@/components/ui/Button";

export function OpsJobActions({ jobId, status }: { jobId: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [showRework, setShowRework] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2.5">
        <Button
          loading={pending}
          className="shadow-2xs hover:shadow-md hover:shadow-emerald-500/20 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 inline-flex items-center gap-1.5"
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
                router.refresh();
              }
            });
          }}
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-100" />
          <span>Verify &amp; close</span>
        </Button>
        <Button
          variant="secondary"
          loading={pending}
          className="hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 inline-flex items-center gap-1.5"
          onClick={() => {
            setError(null);
            setShowRework((v) => !v);
          }}
          aria-expanded={showRework}
        >
          <RotateCcw className="h-4 w-4 text-slate-500" />
          <span>Request rework</span>
        </Button>
      </div>

      <AnimatePresence>
        {showRework && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="rounded-xl border border-rose-300 bg-rose-50/70 p-3.5 shadow-2xs">
              <label htmlFor={reasonId} className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-900">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>Rework Reason (sent to subcontractor)</span>
              </label>
              <textarea
                id={reasonId}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="e.g. Supply temperature outside the target range (recorded 58°C, max allowed 55°C)"
                className="mt-1.5 w-full rounded-lg border border-rose-300 bg-white p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none"
              />
              <div className="mt-2.5 flex justify-end">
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
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

