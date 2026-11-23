import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SmoothScroll } from "@/features/landing/components/SmoothScroll";
import { HeroGraphic } from "@/features/landing/components/HeroGraphic";
import { InteractiveGateSimulator } from "@/features/landing/components/InteractiveGateSimulator";
import { SavingsCalculator } from "@/features/landing/components/SavingsCalculator";
import { FaqSection } from "@/features/landing/components/FaqSection";
import { MotionReveal } from "@/components/ui/MotionReveal";

export default function Home() {
  return (
    <SmoothScroll>
      <div className="space-y-16 pb-20 pt-2">
        {/* Hero Section with Ambient Lighting */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 backdrop-blur-xl p-8 sm:p-14 shadow-[0_1px_0_0_rgba(255,255,255,1)_inset,0_20px_48px_-12px_rgba(15,23,42,0.06)]">
          {/* Ambient lighting accents */}
          <div className="ambient-glow -top-32 left-1/2 -translate-x-1/2 h-96 w-full max-w-3xl bg-gradient-to-b from-emerald-400/20 via-teal-400/10 to-transparent blur-3xl pointer-events-none" />
          <div className="ambient-glow -right-24 -bottom-24 h-72 w-72 bg-emerald-500/10" />
          <div className="ambient-glow -left-24 -bottom-24 h-72 w-72 bg-teal-500/10" />

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50/90 px-3.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-inset ring-emerald-300/80 shadow-2xs backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              Precision Quality Gate · Clean-Energy Heating Workflows
            </div>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl sm:leading-tight">
              Stop paying for the <span className="gradient-accent">second visit.</span>
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed sm:text-lg font-normal">
              Clean-energy heating rollouts run on tight margins. When a crew marks an installation complete without verifying supply temperatures, system pressure, or outdoor clearances, operations pays the price with costly callbacks. FirstFix enforces a strict verification gate on-site — eliminating avoidable repeat visits and giving contractors objective performance scorecards.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/ops"
                className="shimmer-btn inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.985] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              >
                <span>Open Operations Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            <Link
              href="/install"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/95 px-6 text-sm font-bold text-slate-800 shadow-2xs hover:bg-slate-50 hover:border-slate-400 active:scale-[0.985] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30"
            >
              Try Field Installer App
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 font-medium ml-2">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 border border-slate-200">Instant Demo</span>
              1-Click role preview
            </span>
          </div>
        </div>

        {/* Hero Visual Centerpiece / Interactive Product Showcase */}
        <HeroGraphic />
      </section>

      {/* Enterprise Trust Proof Bar */}
      <section aria-label="Enterprise Trust" className="border-y border-slate-200/80 py-4 -my-4">
        <div className="flex flex-wrap items-center justify-around gap-6 text-xs font-semibold text-slate-500">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Server-Enforced PostgreSQL Gate</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-teal-500" />
            <span>Org-Tenant Data Isolation</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-500" />
            <span>Offline-Resilient Mobile PWA</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            <span>Tamper-Evident Audit Logs</span>
          </div>
        </div>
      </section>

      {/* Real Impact Stats Deck */}
      <MotionReveal>
        <section aria-label="Key Performance Metrics" className="grid gap-4 sm:grid-cols-3">
          <Stat
            label="First-Time-Fix Target"
            value="> 90%"
            sub="Eliminating avoidable contractor callbacks"
            tone="emerald"
          />
          <Stat
            label="Loaded Return Cost"
            value="$280"
            sub="Average cost saved per unnecessary revisit"
            tone="rose"
          />
          <Stat
            label="Verification Gate"
            value="100%"
            sub="Required evidence verified before job closes"
            tone="emerald"
          />
        </section>
      </MotionReveal>

      {/* Interactive Quality Gate Simulator (AJAX-Fast Live Sandbox) */}
      <MotionReveal>
        <section aria-label="Interactive Simulator">
          <InteractiveGateSimulator />
        </section>
      </MotionReveal>

      {/* Interactive Callback Cost Savings Calculator */}
      <MotionReveal>
        <section aria-label="ROI Calculator">
          <SavingsCalculator />
        </section>
      </MotionReveal>

      {/* Modern Bento Grid: Architectural Pillars */}
      <MotionReveal>
        <section aria-label="Platform Architecture" className="space-y-4">
          <div className="text-center max-w-xl mx-auto mb-6">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">Engineered for Operations</span>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">How FirstFix stops callbacks</h2>
            <p className="mt-2 text-xs text-slate-500">Server-enforced quality guarantees across field crews and partner contractors.</p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <div className="bento-frame p-6 sm:p-7">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-sm font-bold text-white shadow-xs mb-4">
                01
              </div>
              <h3 className="text-base font-bold text-slate-900">Field installers verify on-site</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Readings are validated against expected ranges in real time. If flow temperature or pressure is out of range, the technician is alerted immediately to adjust before leaving the building.
              </p>
            </div>

            <div className="bento-frame p-6 sm:p-7">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-sm font-bold text-white shadow-xs mb-4">
                02
              </div>
              <h3 className="text-base font-bold text-slate-900">Ops spots rework drivers instantly</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                First-time-fix rates, open rework tickets, and loaded return costs are tracked live across partner contractors and regional portfolios with automatic root-cause alerts.
              </p>
            </div>

            <div className="bento-frame p-6 sm:p-7 md:col-span-2 lg:col-span-1">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-sm font-bold text-white shadow-xs mb-4">
                03
              </div>
              <h3 className="text-base font-bold text-slate-900">Objective contractor scorecards</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Compare subcontracted installation crews by verified first-time-fix rate rather than subjective status reports. Use verified quality records to allocate volume and settle warranty claims.
              </p>
            </div>
          </div>
        </section>
      </MotionReveal>

      {/* Interactive Demo Personas */}
      <MotionReveal>
        <section aria-label="Demo Personas" className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">Experience the quality gate in action</h2>
              <p className="mt-1 text-xs text-slate-500">Test the complete workflow with pre-configured contractor accounts</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
              Interactive Tour
            </span>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Link
              href="/login?callbackUrl=%2Fops"
              className="group rounded-2xl border border-slate-200/90 bg-slate-50/50 p-6 transition-all hover:border-slate-300 hover:bg-white hover:shadow-md active:scale-[0.99]"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1 text-xs font-bold text-white shadow-2xs">
                  Operations Manager
                </span>
                <span className="text-xs font-bold text-slate-500 group-hover:text-slate-900 group-hover:translate-x-1 transition-transform">
                  Sign in &rarr;
                </span>
              </div>
              <p className="mt-3 text-base font-bold text-slate-900">Ops Review &amp; Analytics Dashboard</p>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Review incoming field submissions, inspect out-of-range sensor readings, trigger rework tickets, and audit subcontractor scorecards.
              </p>
            </Link>

            <Link
              href="/login?callbackUrl=%2Finstall"
              className="group rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-6 transition-all hover:border-emerald-300 hover:bg-white hover:shadow-md active:scale-[0.99]"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-2xs">
                  Field Installer
                </span>
                <span className="text-xs font-bold text-emerald-700 group-hover:translate-x-1 transition-transform">
                  Sign in &rarr;
                </span>
              </div>
              <p className="mt-3 text-base font-bold text-slate-900">Mobile Installer Quality Gate</p>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Record live flow temperatures, log commissioning sign-offs, view blockers in real time, and complete installations on-site.
              </p>
            </Link>
          </div>
        </section>
      </MotionReveal>

      {/* FAQ Accordion */}
      <MotionReveal>
        <section aria-label="Frequently Asked Questions">
          <FaqSection />
        </section>
      </MotionReveal>
    </div>
    </SmoothScroll>
  );
}

function Stat({ label, value, sub, tone = "emerald" }: { label: string; value: string; sub: string; tone?: "emerald" | "rose" }) {
  const border = tone === "rose" ? "border-rose-200/90 bg-rose-50/30" : "border-emerald-200/90 bg-emerald-50/30";
  const text = tone === "rose" ? "text-rose-700" : "text-emerald-700";
  return (
    <div className={`card-premium rounded-2xl border bg-white p-6 ${border}`}>
      <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-2 text-3xl font-black tracking-tight tabular-nums ${text}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-500 font-medium">{sub}</div>
    </div>
  );
}
