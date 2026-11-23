"use client";

import { useState } from "react";
import { CheckCircle2, XCircle, AlertTriangle, ShieldCheck, Sparkles, ArrowRight } from "lucide-react";

export function InteractiveGateSimulator() {
  const [temperature, setTemperature] = useState(49.2);
  const [photoConfirmed, setPhotoConfirmed] = useState(true);
  const [signOffComplete, setSignOffComplete] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  // Validation rules
  const tempPasses = temperature >= 45.0 && temperature <= 55.0;
  const photoPasses = photoConfirmed;
  const signOffPasses = signOffComplete;

  const passedCount = (tempPasses ? 1 : 0) + (photoPasses ? 1 : 0) + (signOffPasses ? 1 : 0);
  const canSubmit = passedCount === 3;

  const handleSubmitSim = () => {
    if (!canSubmit) return;
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3500);
  };

  return (
    <div className="card-premium relative overflow-hidden rounded-3xl p-6 sm:p-8">
      {/* Glow orb */}
      <div className="ambient-glow -top-16 -right-16 h-48 w-48 bg-emerald-400/20" />

      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Interactive Quality Gate Sandbox
            </span>
            <span className="text-xs text-slate-300">·</span>
            <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
              LIVE DEMO
            </span>
          </div>
          <h2 className="mt-1 text-lg font-black tracking-tight text-slate-900 sm:text-xl">
            Test the server-enforced gate in real time
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 font-medium">
            Adjust sensor readings or toggles below to see how the gate instantly blocks incomplete submissions.
          </p>
        </div>

        {/* Gate State Badge with Glow Indicator */}
        <div className="relative inline-flex items-center">
          <span
            className={`absolute -inset-1 rounded-full blur-xs transition-opacity duration-300 ${
              canSubmit
                ? "bg-gradient-to-r from-emerald-500 to-teal-400 opacity-60 animate-pulse"
                : "bg-amber-400 opacity-30"
            }`}
          />
          <span
            className={`relative inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold ring-1 ring-inset transition-all duration-300 ${
              canSubmit
                ? "bg-emerald-950 text-emerald-300 ring-emerald-500/50 shadow-md shadow-emerald-900/30"
                : "bg-amber-950 text-amber-300 ring-amber-500/50"
            }`}
          >
            {canSubmit ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            )}
            Gate: {passedCount} of 3 Passing {canSubmit ? "(Ready to Submit)" : "(Blocked)"}
          </span>
        </div>
      </div>

      {/* Interactive Verification Pipeline */}
      <div className="mt-4 hidden md:block rounded-2xl border border-slate-200/70 bg-gradient-to-r from-slate-50 via-white to-slate-50 p-3 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-mono font-semibold px-4 text-slate-600">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${tempPasses ? "bg-emerald-500" : "bg-rose-500"}`} />
            <span>01: Probe Sensor</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${photoPasses ? "bg-emerald-500" : "bg-rose-500"}`} />
            <span>02: Clearance Cam</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${signOffPasses ? "bg-emerald-500" : "bg-rose-500"}`} />
            <span>03: Sign-Off Protocol</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className={`h-3.5 w-3.5 ${canSubmit ? "text-emerald-600" : "text-amber-500"}`} />
            <span className="font-bold">PostgreSQL Quality Gate</span>
          </div>
        </div>
        {/* Animated Connecting Beams */}
        <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className={`h-full transition-all duration-500 ${
              canSubmit
                ? "w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 animate-pulse"
                : passedCount === 2
                ? "w-2/3 bg-gradient-to-r from-amber-400 to-amber-500"
                : passedCount === 1
                ? "w-1/3 bg-gradient-to-r from-rose-400 to-amber-400"
                : "w-0"
            }`}
          />
        </div>
      </div>

      {/* Interactive Checks Grid */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {/* Check 1: Reading Check with Interactive Slider */}
        <div
          className={`rounded-2xl border p-5 transition-all duration-200 bg-white shadow-2xs ${
            tempPasses ? "border-emerald-200/90 hover:border-emerald-300" : "border-rose-200 bg-rose-50/20"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">01 · Sensor Reading</span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${
                tempPasses
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-rose-50 text-rose-700 ring-rose-200"
              }`}
            >
              {tempPasses ? (
                <>
                  <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-600 inline" /> Pass
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3 mr-1 text-rose-600 inline" /> Out of range
                </>
              )}
            </span>
          </div>
          <p className="mt-2 text-sm font-bold text-slate-900">Supply Flow Temperature</p>

          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-slate-600">Recorded:</span>
              <span className={`font-mono font-black text-sm ${tempPasses ? "text-slate-900" : "text-rose-600"}`}>
                {temperature.toFixed(1)} °C
              </span>
            </div>
            {/* Interactive Slider */}
            <div>
              <input
                type="range"
                min="38"
                max="65"
                step="0.2"
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-0.5">
                <span>38.0°C</span>
                <span className="text-emerald-700 font-bold">Target: 45.0 – 55.0 °C</span>
                <span>65.0°C</span>
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 font-medium">
            Drag slider to simulate manifold probe temperature
          </p>
        </div>

        {/* Check 2: Photo Proof with Toggle */}
        <div
          className={`rounded-2xl border p-5 transition-all duration-200 bg-white shadow-2xs ${
            photoPasses ? "border-emerald-200/90 hover:border-emerald-300" : "border-rose-200 bg-rose-50/20"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">02 · Visual Evidence</span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${
                photoPasses
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-rose-50 text-rose-700 ring-rose-200"
              }`}
            >
              {photoPasses ? (
                <>
                  <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-600 inline" /> Confirmed
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3 mr-1 text-rose-600 inline" /> Missing
                </>
              )}
            </span>
          </div>
          <p className="mt-2 text-sm font-bold text-slate-900">Outdoor Unit Clearance (300mm+)</p>

          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs flex items-center justify-between">
            <div>
              <div className="font-semibold text-slate-800">Clearance Photo</div>
              <div className="text-[11px] text-slate-500">{photoPasses ? "photo_clearance_verified.jpg" : "No photo captured"}</div>
            </div>
            <button
              type="button"
              onClick={() => setPhotoConfirmed(!photoConfirmed)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                photoPasses
                  ? "bg-slate-200 text-slate-700 hover:bg-slate-300"
                  : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
              }`}
            >
              {photoPasses ? "Remove" : "+ Upload Photo"}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 font-medium">
            Simulates real-time camera capture on installer phone
          </p>
        </div>

        {/* Check 3: Handover Sign-off with Toggle */}
        <div
          className={`rounded-2xl border p-5 transition-all duration-200 bg-white shadow-2xs ${
            signOffPasses ? "border-emerald-200/90 hover:border-emerald-300" : "border-rose-200 bg-rose-50/20"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">03 · Compliance Sign-Off</span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${
                signOffPasses
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-rose-50 text-rose-700 ring-rose-200"
              }`}
            >
              {signOffPasses ? (
                <>
                  <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-600 inline" /> Signed
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3 mr-1 text-rose-600 inline" /> Incomplete
                </>
              )}
            </span>
          </div>
          <p className="mt-2 text-sm font-bold text-slate-900">Hydraulic Balancing &amp; Commissioning</p>

          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs flex items-center justify-between">
            <div>
              <div className="font-semibold text-slate-800">Customer Sign-off</div>
              <div className="text-[11px] text-slate-500">{signOffPasses ? "Digital signature on file" : "Pending client sign-off"}</div>
            </div>
            <button
              type="button"
              onClick={() => setSignOffComplete(!signOffComplete)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                signOffPasses
                  ? "bg-slate-200 text-slate-700 hover:bg-slate-300"
                  : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
              }`}
            >
              {signOffPasses ? "Revoke" : "Sign Off"}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 font-medium">
            Satisfies clean-energy warranty and subsidy mandates
          </p>
        </div>
      </div>

      {/* Simulator Action Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <div className="text-xs text-slate-500">
          {!canSubmit ? (
            <span className="font-bold text-rose-600 inline-flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Gate Blocked: {!tempPasses ? "Flow temp out of range (45–55°C). " : ""}{!photoPasses ? "Photo proof required. " : ""}{!signOffPasses ? "Sign-off required. " : ""}</span>
            </span>
          ) : (
            <span className="font-bold text-emerald-700 inline-flex items-center gap-1">
              <ShieldCheck className="h-4 w-4" />
              <span>All required items pass verification. Ready to seal quality record.</span>
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmitSim}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-all duration-200 ${
            canSubmit
              ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 active:scale-95 cursor-pointer"
              : "bg-slate-100 text-slate-400 cursor-not-allowed"
          }`}
        >
          {submitted ? (
            <span className="text-white font-bold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Job Verified &amp; Closed Successfully!
            </span>
          ) : (
            <>
              <span>Submit Installation Job</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
