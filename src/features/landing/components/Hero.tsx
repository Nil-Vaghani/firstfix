"use client";

import { useState } from "react";
import { Lock, CheckCircle2, Thermometer, Camera, CheckSquare, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";

const MIN_TEMP = 35.0;
const MAX_TEMP = 65.0;
const TARGET_MIN = 45.0;
const TARGET_MAX = 55.0;

export function Hero() {
  const [temperature, setTemperature] = useState(49.2);
  const [photoConfirmed, setPhotoConfirmed] = useState(true);
  const [insulationConfirmed, setInsulationConfirmed] = useState(true);
  const [submittedDemo, setSubmittedDemo] = useState(false);

  const tempPasses = temperature >= TARGET_MIN && temperature <= TARGET_MAX;
  const passedCount =
    (tempPasses ? 1 : 0) + (photoConfirmed ? 1 : 0) + (insulationConfirmed ? 1 : 0);
  const canSubmit = passedCount === 3;

  const markerPct = Math.min(
    Math.max(((temperature - MIN_TEMP) / (MAX_TEMP - MIN_TEMP)) * 100, 0),
    100
  );
  const targetStartPct = ((TARGET_MIN - MIN_TEMP) / (MAX_TEMP - MIN_TEMP)) * 100;
  const targetWidthPct = ((TARGET_MAX - TARGET_MIN) / (MAX_TEMP - MIN_TEMP)) * 100;

  const blockers: string[] = [];
  if (!tempPasses) blockers.push("flow temp out of 45.0–55.0 °C range");
  if (!photoConfirmed) blockers.push("validated site photo required");
  if (!insulationConfirmed) blockers.push("pipe insulation check required");

  const handleTemperatureChange = (value: number) => {
    setTemperature(value);
    setSubmittedDemo(false);
  };

  const handleTogglePhoto = () => {
    setPhotoConfirmed((prev) => !prev);
    setSubmittedDemo(false);
  };

  const handleToggleInsulation = () => {
    setInsulationConfirmed((prev) => !prev);
    setSubmittedDemo(false);
  };

  const gateState = submittedDemo ? "submitted" : canSubmit ? "unlocked" : "locked";

  return (
    <div
      className="overflow-hidden rounded-xl border border-border-hairline bg-surface transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm motion-reduce:transition-none motion-reduce:transform-none"
      data-gate-state={gateState}
    >
      {/* Chromeless product header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline bg-surface px-5 py-4 sm:px-6">
        <div>
          <p className="font-mono text-xs font-semibold tracking-wide text-muted tabular-nums">
            JOB FF-2026-0418 · COMMISSIONING GATE
          </p>
          <h2 className="mt-0.5 font-heading text-lg font-semibold text-ink sm:text-xl">
            Air-to-Water Heat Pump · Unit 4B
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-muted tabular-nums">
            {passedCount}/3 verified
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors duration-200 ease-out motion-reduce:transition-none ${
              canSubmit
                ? "bg-success-bg text-pass-green ring-success-border"
                : "bg-danger-bg text-rework-rose ring-danger-border"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full transition-colors duration-200 ease-out motion-reduce:transition-none ${
                canSubmit ? "bg-pass-green" : "bg-rework-rose"
              }`}
              aria-hidden="true"
            />
            {canSubmit ? "PASS" : "BLOCKED"}
          </span>
        </div>
      </div>

      {/* 3 hairline-divided interactive verification checks (no nested cards) */}
      <div className="divide-y divide-border-hairline">
        {/* Check 1: Supply Flow Temperature */}
        <div className="px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Thermometer className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
              <label
                htmlFor="hero-temp-slider"
                className="text-sm font-semibold text-ink"
              >
                Supply Flow Temperature
              </label>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-sm font-bold text-ink tabular-nums">
                {temperature.toFixed(1)} °C
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset transition-colors duration-200 ease-out motion-reduce:transition-none ${
                  tempPasses
                    ? "bg-success-bg text-pass-green ring-success-border"
                    : "bg-danger-bg text-rework-rose ring-danger-border"
                }`}
              >
                {tempPasses ? "PASS" : "BLOCKED"}
              </span>
            </div>
          </div>

          <div className="mt-3">
            <div
              className="relative h-2 w-full rounded-full bg-slate-200"
              aria-hidden="true"
            >
              <div
                className="absolute top-0 h-full rounded-full bg-success-border"
                style={{
                  left: `${targetStartPct}%`,
                  width: `${targetWidthPct}%`,
                }}
              />
              <div
                className={`absolute top-1/2 h-3.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,background-color] duration-200 ease-out motion-reduce:transition-none ${
                  tempPasses ? "bg-pass-green" : "bg-rework-rose"
                }`}
                style={{ left: `${markerPct}%` }}
              />
            </div>

            <input
              id="hero-temp-slider"
              type="range"
              min={MIN_TEMP}
              max={MAX_TEMP}
              step="0.2"
              value={temperature}
              onChange={(e) => handleTemperatureChange(parseFloat(e.target.value))}
              aria-describedby="hero-temp-range-note"
              className="mt-1 min-h-11 w-full cursor-pointer accent-brand-navy"
            />
            <div
              id="hero-temp-range-note"
              className="flex justify-between text-xs text-muted tabular-nums"
            >
              <span>35.0 °C</span>
              <span className="font-medium text-body">Target band: 45.0–55.0 °C</span>
              <span>65.0 °C</span>
            </div>
          </div>
        </div>

        {/* Check 2: Manifold & Piping Photo */}
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <Camera className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
              <span className="text-sm font-semibold text-ink">
                Manifold &amp; Piping Photo
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset transition-colors duration-200 ease-out motion-reduce:transition-none ${
                  photoConfirmed
                    ? "bg-success-bg text-pass-green ring-success-border"
                    : "bg-danger-bg text-rework-rose ring-danger-border"
                }`}
              >
                {photoConfirmed ? "PASS" : "BLOCKED"}
              </span>
            </div>
            <p className="mt-1 text-xs text-body tabular-nums">
              {photoConfirmed
                ? "manifold-clearance.jpg · 2.4 MB · File signature verified"
                : "Missing required photo (JPEG/PNG/WebP/HEIC, ≤ 5 MB)"}
            </p>
          </div>

          <button
            type="button"
            onClick={handleTogglePhoto}
            aria-pressed={photoConfirmed}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border-hairline bg-surface px-4 text-xs font-semibold text-ink transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:bg-surface-subtle active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            {photoConfirmed ? "Simulate missing photo" : "Upload validated photo"}
          </button>
        </div>

        {/* Check 3: Primary Pipe Insulation Check */}
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <CheckSquare className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
              <span className="text-sm font-semibold text-ink">
                Primary Pipe Insulation Check
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset transition-colors duration-200 ease-out motion-reduce:transition-none ${
                  insulationConfirmed
                    ? "bg-success-bg text-pass-green ring-success-border"
                    : "bg-danger-bg text-rework-rose ring-danger-border"
                }`}
              >
                {insulationConfirmed ? "PASS" : "BLOCKED"}
              </span>
            </div>
            <p className="mt-1 text-xs text-body">
              {insulationConfirmed
                ? "Confirmed continuous vapor-tight lagging on primary flow & return"
                : "Installer confirmation required before gate can unlock"}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={insulationConfirmed}
            onClick={handleToggleInsulation}
            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 ${
              insulationConfirmed
                ? "border-success-border bg-success-bg text-pass-green hover:bg-emerald-100"
                : "border-border-hairline bg-surface text-ink hover:border-slate-300 hover:bg-surface-subtle"
            }`}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {insulationConfirmed ? "Confirmed" : "Confirm check"}
          </button>
        </div>
      </div>

      {/* Gate Footer with focal lock-to-check motion */}
      <div className="flex flex-col gap-3 border-t border-border-hairline bg-surface-subtle px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs leading-relaxed text-body" aria-live="polite">
          {submittedDemo ? (
            <span className="font-semibold text-pass-green">
              Job FF-2026-0418 submitted for operations review.
            </span>
          ) : canSubmit ? (
            "All 3 checks verified. Verification gate unlocked."
          ) : (
            <span className="font-medium text-rework-rose">
              Gate locked: {blockers.join("; ")}.
            </span>
          )}
        </p>

        <div className="flex items-center gap-2">
          {submittedDemo ? (
            <Button
              type="button"
              variant="secondary"
              size="field"
              onClick={() => setSubmittedDemo(false)}
              className="w-full ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none sm:w-auto"
            >
              Reset gate preview
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="field"
              disabled={!canSubmit}
              onClick={() => setSubmittedDemo(true)}
              className="gate-unlock-target ff-gate-btn w-full shrink-0 ease-out enabled:hover:-translate-y-0.5 enabled:active:translate-y-0 enabled:active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none sm:w-auto"
            >
              <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
                <Lock className="gate-icon-lock h-4 w-4" />
                <CheckCircle2 className="gate-icon-check h-4 w-4" />
              </span>
              <span>Complete Commissioning</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
