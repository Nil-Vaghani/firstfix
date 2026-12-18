import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "FirstFix — Stop Paying for the Second Visit",
  description:
    "Prevent avoidable repeat truck rolls on heat-pump rollouts with live reading tolerances, verified site photos, and subcontractor First-Time-Fix scorecards.",
};
import { LandingHeader } from "@/features/landing/components/LandingHeader";
import { Hero } from "@/features/landing/components/Hero";
import { SavingsCalculator } from "@/features/landing/components/SavingsCalculator";
import { FaqSection } from "@/features/landing/components/FaqSection";
import { RequestPilot } from "@/features/landing/components/RequestPilot";
import { LandingFooter } from "@/features/landing/components/LandingFooter";
import { getContactEmail } from "@/lib/contact";

const WORKFLOW_MODULES = [
  {
    title: "Live Tolerance Enforcement",
    description:
      "Readings for supply flow temperature (45.0–55.0 °C) and system pressure (1.0–2.0 bar) are validated live against job thresholds on-site, flagging out-of-range measurements before crews pack up.",
    meta: "45.0–55.0 °C · 1.0–2.0 bar",
  },
  {
    title: "Validated Site Photo Gate",
    description:
      "Mandatory commissioning photos upload directly under unique server-generated keys, checked by server-side file-signature verification (JPEG, PNG, WebP, HEIC) under a strict 5 MB cap to reject placeholder or spoofed files.",
    meta: "File-signature check · ≤ 5 MB",
  },
  {
    title: "Server-Enforced Completion Lock",
    description:
      "Completion rules are enforced both on mobile and inside atomic server checks during job submission and operations review—blocking incomplete jobs even if a connection drops or is retried.",
    meta: "Atomic submit & review lock",
  },
  {
    title: "Portfolio Scorecards & Print-Gated A4 Protocols",
    description:
      "Operations tracks First-Time-Fix rates, repeat-visit counts, and callback cost attribution by subcontractor, with clean A4 handover certificates unlocked strictly after verification.",
    meta: "FTF % · Verified-only A4 print",
  },
] as const;

const PILOT_NEXT_STEPS = [
  {
    title: "Share your current check template",
    detail:
      "Send the flow temperature, pressure, and photo requirements your subcontractors sign off today.",
  },
  {
    title: "Configure live tolerances for your team",
    detail:
      "We set up your organization workspace with sample buildings, target ranges, and partner subcontractor scorecards.",
  },
  {
    title: "Track First-Time-Fix on live installs",
    detail:
      "Measure blocked submissions, rework drivers, and verified handover protocols across your rollout.",
  },
] as const;

export default function Home() {
  const contactEmail = getContactEmail();
  const showPilotCta = process.env.NEXT_PUBLIC_SHOW_PILOT_CTA !== "false";

  return (
    <div className="min-h-full bg-surface-subtle text-ink">
      {/* Section 1: Sticky Header */}
      <LandingHeader />

      {/* Section 2: Hero with Live Verification Gate Preview */}
      <section className="bg-surface-subtle py-12 sm:py-16 lg:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:col-span-5">
            <h1 className="font-heading text-[40px] leading-[48px] font-bold tracking-tight text-ink sm:text-[56px] sm:leading-[64px]">
              Stop paying for the second visit.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-body sm:text-lg">
              Every avoidable repeat truck roll drains roughly $280 from your heat-pump rollout margin. FirstFix blocks incomplete jobs on-site until meter readings and photo checks pass—giving operations real-time First-Time-Fix visibility.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
              <Link
                href="/login?callbackUrl=%2Fops"
                className="ff-gate-btn inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-6 py-3 text-sm font-semibold text-white transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:bg-slate-800 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 sm:w-auto"
              >
                Try the live demo
              </Link>
              <Link
                href="/login?callbackUrl=%2Finstall"
                className="group inline-flex min-h-11 w-full items-center justify-center gap-1.5 border-b border-border-hairline px-1 text-sm font-semibold text-ink transition-opacity duration-150 ease-out hover:opacity-80 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 sm:w-auto sm:justify-start"
              >
                <span>See the installer app</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 ease-out group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:transform-none"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-border-hairline pt-5">
              <div>
                <dt className="text-xs font-medium text-muted">Flow target</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-ink tabular-nums">
                  45.0–55.0 °C
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Pressure band</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-ink tabular-nums">
                  1.0–2.0 bar
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Photo gate</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-ink tabular-nums">
                  ≤ 5 MB verified
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7">
            <Hero />
          </div>
        </div>
      </section>

      {/* Section 3: Who It's For Editorial Band */}
      <section
        aria-label="Who it is for"
        className="border-y border-border-hairline bg-surface py-14 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-heading text-[30px] leading-[38px] font-semibold tracking-tight text-ink">
            Built for rollout teams and field crews
          </h2>

          <div className="mt-8 grid border-t border-border-hairline lg:grid-cols-2">
            <div className="py-8 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm motion-reduce:transition-none motion-reduce:transform-none lg:border-r lg:border-border-hairline lg:pr-10">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-heading text-xl font-semibold text-ink">
                  Operations Managers &amp; Rollout Leads
                </h3>
                <span className="text-xs font-medium text-muted">
                  Operations view
                </span>
              </div>
              <p className="mt-3 text-base leading-relaxed text-body">
                Monitor First-Time-Fix rates, repeat-visit counts, and callback cost attribution across every subcontracted crew. Inspect submitted site photos, trigger rework when checks fall short, and print A4 commissioning protocols once verified.
              </p>
              <Link
                href="/login?callbackUrl=%2Fops"
                className="group mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink transition-opacity duration-150 ease-out hover:opacity-80 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
              >
                <span>Open operations dashboard</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 ease-out group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:transform-none"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div className="border-t border-border-hairline py-8 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm motion-reduce:transition-none motion-reduce:transform-none lg:border-t-0 lg:pl-10">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-heading text-xl font-semibold text-ink">
                  Field Installers &amp; Subcontractors
                </h3>
                <span className="text-xs font-medium text-muted">
                  Mobile field view
                </span>
              </div>
              <p className="mt-3 text-base leading-relaxed text-body">
                Work through unambiguous mobile checklists with live threshold validation (45.0–55.0 °C flow, 1.0–2.0 bar pressure), ≤ 5 MB site photo verification, and 44px+ glove-friendly controls that show exactly what is missing before leaving site.
              </p>
              <Link
                href="/login?callbackUrl=%2Finstall"
                className="group mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink transition-opacity duration-150 ease-out hover:opacity-80 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
              >
                <span>See the installer workflow</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 ease-out group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:transform-none"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: How FirstFix Stops Repeat Visits */}
      <section
        id="how-it-works"
        aria-label="How FirstFix stops repeat visits"
        className="bg-surface-subtle py-14 sm:py-20"
      >
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
            <h2 className="font-heading text-[30px] leading-[38px] font-semibold tracking-tight text-ink">
              How FirstFix stops repeat visits
            </h2>
            <p className="mt-3 text-base leading-relaxed text-body">
              Informal checklists let crews drive off with missing photos or unverified temperatures. FirstFix enforces every tolerance at the moment of job submission.
            </p>

            <div className="mt-6 space-y-2.5 border-t border-border-hairline pt-5">
              <div className="flex items-center gap-3 text-xs">
                <span className="inline-flex w-20 justify-center rounded-full bg-success-bg px-2 py-0.5 font-semibold text-pass-green ring-1 ring-inset ring-success-border">
                  PASS
                </span>
                <span className="text-body">Within range &amp; photo confirmed</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="inline-flex w-20 justify-center rounded-full bg-warning-bg px-2 py-0.5 font-semibold text-review-amber ring-1 ring-inset ring-warning-border">
                  REVIEW
                </span>
                <span className="text-body">Submitted for ops sign-off</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="inline-flex w-20 justify-center rounded-full bg-danger-bg px-2 py-0.5 font-semibold text-rework-rose ring-1 ring-inset ring-danger-border">
                  REWORK
                </span>
                <span className="text-body">Blocked or returned for fix</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm motion-reduce:transition-none motion-reduce:transform-none">
              {WORKFLOW_MODULES.map((mod) => (
                <div key={mod.title} className="p-6 transition-colors duration-150 ease-out hover:bg-surface-subtle/50 motion-reduce:transition-none sm:p-7">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-heading text-xl font-semibold text-ink">
                      {mod.title}
                    </h3>
                    <span className="font-mono text-xs font-medium text-muted tabular-nums">
                      {mod.meta}
                    </span>
                  </div>
                  <p className="mt-2.5 text-base leading-relaxed text-body">
                    {mod.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Illustrative Callback-Savings Calculator */}
      <section
        id="calculator"
        aria-label="Callback savings calculator"
        className="border-y border-border-hairline bg-surface py-14 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SavingsCalculator />
        </div>
      </section>

      {/* Section 6: FAQ Accordion */}
      <section
        id="faq"
        aria-label="Frequently asked questions"
        className="bg-surface-subtle py-14 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <FaqSection showPilotCta={showPilotCta} />
        </div>
      </section>

      {/* Section 7: Request a Pilot Split */}
      {showPilotCta && (
        <section
          id="pilot"
          aria-label="Request a pilot"
          className="border-t border-border-hairline bg-surface py-14 sm:py-20"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-12">
            <div className="lg:col-span-5">
              <h2 className="font-heading text-[32px] leading-[40px] font-bold tracking-tight text-ink sm:text-[40px] sm:leading-[48px]">
                Request a pilot
              </h2>
              <p className="mt-3 text-base leading-relaxed text-body">
                Test FirstFix on a subset of active heat-pump installs and baseline your First-Time-Fix rate against existing sign-offs.
              </p>

              <ul className="mt-7 divide-y divide-border-hairline border-y border-border-hairline">
                {PILOT_NEXT_STEPS.map((step) => (
                  <li key={step.title} className="py-4">
                    <p className="text-sm font-semibold text-ink">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-body">
                      {step.detail}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-7">
              <RequestPilot contactEmail={contactEmail} />
            </div>
          </div>
        </section>
      )}

      {/* Section 8: Landing Footer */}
      <LandingFooter contactEmail={contactEmail} showPilotCta={showPilotCta} />
    </div>
  );
}
