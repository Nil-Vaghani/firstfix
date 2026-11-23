"use client";

import { useState } from "react";
import { Camera, CheckCircle2 } from "lucide-react";

export function HeroGraphic() {
  const [activeTab, setActiveTab] = useState<"live-gate" | "scorecard">("live-gate");
  const [pulseTemp, setPulseTemp] = useState(49.2);

  return (
    <div className="relative mx-auto mt-10 w-full max-w-5xl">
      {/* Ambient multi-point backlights for deep atmospheric glow */}
      <div className="ambient-glow -top-12 left-1/4 h-64 w-96 bg-emerald-500/20 blur-3xl pointer-events-none" />
      <div className="ambient-glow -bottom-10 right-1/4 h-64 w-96 bg-teal-500/15 blur-3xl pointer-events-none" />

      {/* Main Glassmorphic Device Frame */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-700/60 bg-slate-950/95 text-white shadow-[0_25px_60px_-15px_rgba(15,23,42,0.65),0_0_0_1px_rgba(255,255,255,0.08)_inset] backdrop-blur-2xl">
        {/* Window Chrome Header Bar */}
        <div className="flex flex-wrap items-center justify-between border-b border-slate-800/80 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-rose-500/80 ring-1 ring-rose-400/40" />
            <span className="h-3 w-3 rounded-full bg-amber-500/80 ring-1 ring-amber-400/40" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/80 ring-1 ring-emerald-400/40" />
            <span className="ml-3 hidden font-mono text-xs text-slate-400 sm:inline-block">
              firstfix.app/ops/jobs/FF-2026-0842 · Quality Review
            </span>
          </div>

          {/* Interactive Mode Switcher with crisp transitions */}
          <div className="relative flex items-center gap-1 rounded-xl bg-slate-900 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab("live-gate")}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                activeTab === "live-gate"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Live Verification Gate
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("scorecard")}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                activeTab === "scorecard"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Partner Scorecard
            </button>
          </div>
        </div>

        {/* Tab Content: Stable height with smooth cross-fade */}
        <div className="p-5 sm:p-7 transition-opacity duration-200">
          {activeTab === "live-gate" ? (
            <div className="space-y-6">
              {/* Job Metadata Bar */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800/60 pb-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-2 py-0.5 rounded-md">
                      JOB #FF-2026-0842
                    </span>
                    <span className="text-xs text-slate-400 font-medium">Heat Pump Commissioning</span>
                  </div>
                  <h3 className="mt-1 text-lg font-bold tracking-tight text-white sm:text-xl">
                    Vaillant aroTHERM plus 7kW · Site #4092
                  </h3>
                  <p className="text-xs text-slate-400">
                    100 Metro Parkway, San Francisco, CA · Assigned to <span className="text-slate-200 font-semibold">Apex Climate Systems (Marcus Weber)</span>
                  </p>
                </div>

                {/* Real-time Enforced Gate Seal */}
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/40 p-3 text-right">
                    <div className="flex items-center justify-end gap-1.5 text-xs font-bold text-emerald-400">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      GATE STATUS: 3/3 PASSING
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-emerald-300/80">
                      Server-Enforced Gate
                    </div>
                  </div>
                </div>
              </div>

              {/* Three Verification Gate Cards */}
              <div className="grid gap-4 md:grid-cols-3">
                {/* Card 1: Sensor Reading with SVG wave */}
                <div className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-emerald-500/40 hover:bg-slate-900/90 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-400">01 · MANIFOLD SENSOR</span>
                      <span className="rounded-full bg-emerald-950/80 px-2 py-0.5 font-bold text-emerald-400 border border-emerald-700/50">
                        ✓ PASS
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-2xl font-black font-mono tracking-tight text-white">
                        {pulseTemp.toFixed(1)}°C
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400">
                        Target: 45.0–55.0°C
                      </span>
                    </div>
                    {/* Real-time SVG sparkline */}
                    <div className="mt-3 h-12 w-full overflow-hidden rounded-lg bg-slate-950/70 p-1">
                      <svg className="h-full w-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="sensorGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M0 20 Q 20 10, 40 18 T 80 12 T 100 15 L 100 30 L 0 30 Z"
                          fill="url(#sensorGrad)"
                        />
                        <path
                          d="M0 20 Q 20 10, 40 18 T 80 12 T 100 15"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="2"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-800/50">
                    <span>Delta-T: 4.8K (Compliant)</span>
                    <button
                      type="button"
                      onClick={() => setPulseTemp((prev) => (prev >= 52 ? 46.5 : prev + 1.2))}
                      className="text-emerald-400 hover:text-emerald-300 font-bold underline cursor-pointer"
                    >
                      Simulate Pulse ↻
                    </button>
                  </div>
                </div>

                {/* Card 2: Visual Evidence Clearance */}
                <div className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-emerald-500/40 hover:bg-slate-900/90 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-400">02 · VISUAL EVIDENCE</span>
                      <span className="rounded-full bg-emerald-950/80 px-2 py-0.5 font-bold text-emerald-400 border border-emerald-700/50">
                        ✓ CONFIRMED
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-base font-bold text-white tracking-tight truncate">
                        Outdoor Clearance
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400">
                        320mm / 300mm min
                      </span>
                    </div>
                    {/* Clean photo evidence preview */}
                    <div className="mt-3 h-12 w-full rounded-lg bg-slate-950/70 border border-slate-800/80 px-3 flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
                          <Camera className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 truncate">
                          <div className="text-xs font-semibold text-slate-200 truncate">
                            Clearance Photo
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            EXIF · 2.4 MB · GPS Geotagged
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded bg-emerald-950/80 px-1.5 py-0.5 text-[10px] font-mono font-bold text-emerald-400 border border-emerald-800/50 ml-2">
                        SHA-256
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-800/50">
                    <span className="whitespace-nowrap">Immutable R2 Storage</span>
                    <span className="text-emerald-400 whitespace-nowrap font-medium">Magic-Bytes Validated</span>
                  </div>
                </div>

                {/* Card 3: Mandate Sign-Off */}
                <div className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-emerald-500/40 hover:bg-slate-900/90 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-400">03 · HYDRAULIC PROTOCOL</span>
                      <span className="rounded-full bg-emerald-950/80 px-2 py-0.5 font-bold text-emerald-400 border border-emerald-700/50">
                        ✓ SIGNED
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-base font-bold text-white tracking-tight truncate">
                        Digital Handover
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400">
                        Dual Sign-off
                      </span>
                    </div>
                    <div className="mt-3 h-12 w-full rounded-lg bg-slate-950/70 border border-slate-800/80 px-3 flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-teal-500/15 text-teal-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 truncate">
                          <div className="text-xs font-semibold text-slate-200 truncate">
                            Handover Certificate
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            Customer &amp; Master Tech
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-emerald-400 text-xs font-bold">
                        ✓ Locked
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-800/50">
                    <span>Warranties Active</span>
                    <span className="text-emerald-400">Subsidy Ready</span>
                  </div>
                </div>
              </div>

              {/* Bottom Verification Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span>Zero Bypass Architecture: Server rejects closing jobs if any check fails.</span>
                </div>
                <div className="font-mono font-bold text-emerald-400">
                  Loaded Callback Savings: $280 / visit
                </div>
              </div>
            </div>
          ) : (
            /* Tab Content: Partner Scorecard View */
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800/60 pb-4">
                <div>
                  <h4 className="text-base font-bold text-white">Subcontractor Quality Index (First-Time-Fix)</h4>
                  <p className="text-xs text-slate-400">Objective analytics based on verified site gate results.</p>
                </div>
                <span className="rounded-full bg-emerald-950 px-3 py-1 font-mono text-xs font-bold text-emerald-400 border border-emerald-700/50">
                  Target: &gt; 90% FTF
                </span>
              </div>

              <div className="space-y-3">
                {[
                  { name: "Apex Climate Systems", ftf: "95.2%", rework: "$0", jobs: 42, tone: "emerald" },
                  { name: "Nordic Heat Partners", ftf: "92.0%", rework: "$280", jobs: 28, tone: "emerald" },
                  { name: "Vanguard Hydronics", ftf: "78.4%", rework: "$1,680", jobs: 31, tone: "rose" },
                ].map((sub, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-800 font-mono text-xs font-bold text-slate-300">
                        #{i + 1}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white">{sub.name}</div>
                        <div className="text-[11px] text-slate-400">{sub.jobs} installations completed</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono">
                      <div>
                        <span className="text-slate-400">FTF Rate: </span>
                        <span className={`font-bold ${sub.tone === "emerald" ? "text-emerald-400" : "text-rose-400"}`}>
                          {sub.ftf}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Rework Cost: </span>
                        <span className={`font-bold ${sub.rework === "$0" ? "text-slate-400" : "text-rose-400"}`}>
                          {sub.rework}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
