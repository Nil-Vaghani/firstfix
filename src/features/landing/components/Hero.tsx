"use client";

import { useState, useSyncExternalStore } from "react";
import { Lock, CheckCircle2, Thermometer, Camera, CheckSquare } from "lucide-react";
import type { ReactNode } from "react";

const FOCAL_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

export function Hero() {
  const [temperature, setTemperature] = useState(49.2);
  const [photoConfirmed, setPhotoConfirmed] = useState(true);
  const [insulationConfirmed, setInsulationConfirmed] = useState(true);
  const reducedMotion = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );

  const tempPasses = temperature >= 45.0 && temperature <= 55.0;
  const passedCount = (tempPasses ? 1 : 0) + (photoConfirmed ? 1 : 0) + (insulationConfirmed ? 1 : 0);
  const canSubmit = passedCount === 3;
  const transition = reducedMotion ? "none" : `opacity 240ms ${FOCAL_EASE}, transform 240ms ${FOCAL_EASE}`;

  const renderCheckRow = (
    label: string,
    value: string,
    target: string,
    passes: boolean,
    icon: ReactNode,
    extra?: ReactNode
  ) => (
    <div key={label} className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-hairline bg-surface-subtle text-brand-navy" aria-hidden="true">
            {icon}
          </span>
          <span className="text-sm font-semibold text-ink">{label}</span>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold ring-1 ring-inset ${
            passes
              ? "bg-success-bg text-pass-green ring-success-border"
              : "bg-danger-bg text-rework-rose ring-danger-border"
          }`}
        >
          {passes ? "PASS" : "BLOCKED"}
        </span>
      </div>
      <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-mono font-semibold tabular-nums text-ink">{value}</span>
        <span className="text-[13px] text-body tabular-nums">{target}</span>
      </div>
      {extra}
    </div>
  );

  return (
    <div className="w-full">
      <div className="overflow-hidden rounded-xl border border-border-hairline bg-surface">
        {/* Header bar — real product UI, no window chrome */}
        <div className="flex flex-col gap-3 border-b border-border-hairline bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div>
            <h2 className="text-xl font-heading font-semibold text-ink">
              Heat Pump Commissioning · Austin, TX
            </h2>
            <p className="mt-0.5 font-mono text-[13px] text-body">
              Job FF-2026-0842 · {passedCount}/3 checks verified
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-border-hairline bg-surface px-3 py-1.5 text-[13px] font-semibold text-ink">
            <span
              className={`h-2 w-2 rounded-full ${canSubmit ? "bg-pass-green" : "bg-rework-rose"}`}
              aria-hidden="true"
            />
            <span>{canSubmit ? "Gate unlocked" : "Gate blocked"}</span>
          </div>
        </div>

        {/* Checks list — flat divider rows, no nested cards */}
        <div className="divide-y divide-border-hairline">
          {renderCheckRow(
            "Supply Flow Temperature",
            `${temperature.toFixed(1)} °C`,
            "Target: 45.0–55.0 °C",
            tempPasses,
            <Thermometer className="h-4 w-4" />,
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-brand-navy"
                style={{
                  width: `${Math.min(Math.max((temperature - 38) / (65 - 38), 0), 1) * 100}%`,
                  transition: reducedMotion ? "none" : `width 240ms ${FOCAL_EASE}`,
                }}
              />
            </div>
          )}
          {renderCheckRow(
            "Outdoor Clearance Photo",
            photoConfirmed ? "Validated R2 photo verified" : "No photo uploaded",
            "300mm min clearance",
            photoConfirmed,
            <Camera className="h-4 w-4" />
          )}
          {renderCheckRow(
            "Pipework Insulation Check",
            insulationConfirmed ? "Confirmed on-site" : "Pending confirmation",
            "Required boolean check",
            insulationConfirmed,
            <CheckSquare className="h-4 w-4" />
          )}
        </div>

        {/* Interactive sandbox controls + Submit Gate */}
        <div className="border-t border-border-hairline bg-surface-subtle p-4 sm:p-6 space-y-5">
          <div className="space-y-2">
            <label htmlFor="hero-temp-slider" className="flex items-center justify-between text-sm font-semibold text-ink">
              <span>Test flow temperature threshold</span>
              <span className="font-mono tabular-nums text-body">{temperature.toFixed(1)} °C</span>
            </label>
            <div className="space-y-1.5">
              <div className="relative h-2 w-full rounded-full bg-slate-200" aria-hidden="true">
                <div
                  className="absolute top-0 h-full rounded-full bg-success-border/70"
                  style={{ left: "25.9%", width: "37.1%" }}
                />
              </div>
              <input
                id="hero-temp-slider"
                type="range"
                min="38"
                max="65"
                step="0.2"
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
                className="min-h-11 w-full accent-brand-navy cursor-pointer"
              />
            </div>
            <div className="flex justify-between font-mono text-[13px] tabular-nums text-body">
              <span>38.0 °C</span>
              <span className="font-semibold text-ink">Target: 45.0–55.0 °C</span>
              <span>65.0 °C</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setPhotoConfirmed((p) => !p)}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {photoConfirmed ? "Simulate missing photo" : "Restore clearance photo"}
            </button>
            <button
              type="button"
              onClick={() => setInsulationConfirmed((s) => !s)}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {insulationConfirmed ? "Uncheck insulation" : "Confirm insulation"}
            </button>
          </div>

          <div className="flex flex-col gap-3 border-t border-border-hairline pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-body">
              {canSubmit
                ? "All required items verified. Ready to submit job."
                : `Blocked: ${!tempPasses ? "flow temperature out of range (45–55 °C). " : ""}${!photoConfirmed ? "clearance photo required. " : ""}${!insulationConfirmed ? "insulation check required." : ""}`}
            </p>
            <button
              type="button"
              disabled={!canSubmit}
              style={{ transition }}
              className={`inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-navy px-6 py-2.5 text-sm font-semibold text-white sm:w-auto ${
                canSubmit ? "opacity-100" : "opacity-50 cursor-not-allowed"
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2`}
            >
              {canSubmit ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Submit Installation Job</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Submit Installation Job</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
