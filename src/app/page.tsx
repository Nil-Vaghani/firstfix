import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/features/landing/components/Hero";
import { SavingsCalculator } from "@/features/landing/components/SavingsCalculator";
import { FaqSection } from "@/features/landing/components/FaqSection";
import { RequestPilot } from "@/features/landing/components/RequestPilot";
import { getContactEmail } from "@/lib/contact";

export default function Home() {
  const contactEmail = getContactEmail();

  return (
    <div className="space-y-16 pb-20 pt-2">
      {/* Hero — primary conversion surface */}
      <section className="pt-4 sm:pt-8">
        <div className="max-w-3xl">
          <h1 className="text-[40px] leading-[48px] font-heading font-bold tracking-tight text-ink sm:text-[56px] sm:leading-[64px]">
            Stop paying for the second visit.
          </h1>
          <p className="mt-5 text-base leading-relaxed font-sans text-body sm:text-lg">
            Every repeat truck roll costs your rollout margin. FirstFix blocks incomplete jobs on-site until required meter readings and photo checks pass—giving operations first-time-fix rates and contractor scorecards up to date on every load.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Link
              href="/login?callbackUrl=%2Fops"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-navy px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 sm:w-auto"
            >
              Try the live demo
            </Link>
            <Link
              href="/login?callbackUrl=%2Finstall"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-hairline bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 sm:w-auto"
            >
              See the installer app{" "}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="mt-10 sm:mt-12">
          <Hero />
        </div>
      </section>

      {/* Who it's for — full-width editorial band (no boxed card) */}
      <section aria-label="Who it's for" className="border-y border-border-hairline bg-surface py-10 sm:py-12">
        <h2 className="text-[30px] leading-[38px] font-heading font-semibold tracking-tight text-ink">
          Built for rollout teams and field crews
        </h2>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div className="border-t border-border-hairline pt-4">
            <h3 className="text-lg font-heading font-semibold text-ink">Operations &amp; Rollout Leads</h3>
            <p className="mt-2 text-base leading-relaxed text-body">
              Track First-Time-Fix (FTF) rates, repeat-visit counts, and callback costs across every subcontracted crew before warranty claims pile up.
            </p>
          </div>
          <div className="border-t border-border-hairline pt-4">
            <h3 className="text-lg font-heading font-semibold text-ink">Field Installers &amp; Subcontractors</h3>
            <p className="mt-2 text-base leading-relaxed text-body">
              Follow a clear mobile checklist with live reading ranges and photo uploads—knowing every required item passes before leaving site.
            </p>
          </div>
        </div>
      </section>

      {/* How it works — asymmetric sticky heading + hairline list */}
      <section aria-label="How it works" className="grid gap-8 lg:grid-cols-[1fr_1.5fr] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <h2 className="text-[30px] leading-[38px] font-heading font-semibold tracking-tight text-ink">
            How FirstFix stops repeat visits
          </h2>
          <p className="mt-3 text-base leading-relaxed text-body">
            Replace informal sign-offs with a verification gate enforced at job completion.
          </p>
        </div>
        <div className="divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface">
          <div className="p-6">
            <h3 className="text-lg font-heading font-semibold text-ink">Assign with target tolerances</h3>
            <p className="mt-1.5 text-base leading-relaxed text-body">
              Dispatch installation, survey, or commissioning jobs with required temperature ranges, pressure checks, and photo angles.
            </p>
          </div>
          <div className="p-6">
            <h3 className="text-lg font-heading font-semibold text-ink">Verify on-site before sign-off</h3>
            <p className="mt-1.5 text-base leading-relaxed text-body">
              The submission gate stays locked until every required reading is within range and every required photo is uploaded and verified.
            </p>
          </div>
          <div className="p-6">
            <h3 className="text-lg font-heading font-semibold text-ink">Review portfolio &amp; scorecards</h3>
            <p className="mt-1.5 text-base leading-relaxed text-body">
              Spot repeat-visit drivers by subcontractor, review submitted photos in operations, and print commissioning protocols for handover.
            </p>
          </div>
        </div>
      </section>

      {/* ROI Calculator — flattened section, editable assumptions, illustrative output */}
      <section aria-label="ROI Calculator" className="rounded-xl border border-border-hairline bg-surface p-6 sm:p-10">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-[30px] leading-[38px] font-heading font-semibold tracking-tight text-ink">
            Estimate avoided callback costs
          </h2>
          <p className="mt-2 text-base leading-relaxed text-body">
            Adjust your monthly volume and editable assumptions below. Output is an <strong>illustrative estimate</strong>.
          </p>
        </div>
        <SavingsCalculator />
      </section>

      {/* FAQ — centered narrow column */}
      <section aria-label="Frequently Asked Questions" className="rounded-xl border border-border-hairline bg-surface-subtle p-6 sm:p-10">
        <FaqSection />
      </section>

      {/* Request a pilot — 2-column split */}
      {contactEmail && (
        <section aria-label="Request a pilot" className="rounded-xl border border-border-hairline bg-surface p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:items-start">
            <div>
              <h2 className="text-[30px] leading-[38px] font-heading font-semibold tracking-tight text-ink">
                Request a pilot
              </h2>
              <p className="mt-2 text-base leading-relaxed text-body">
                Run FirstFix on your next heat-pump rollout and measure your first-time-fix rate on live jobs.
              </p>
              <p className="mt-4 text-sm text-body">
                Prefer direct email? Write to{" "}
                <a href={`mailto:${contactEmail}`} className="font-semibold text-brand-navy underline">
                  {contactEmail}
                </a>
                .
              </p>
            </div>
            <RequestPilot contactEmail={contactEmail} />
          </div>
        </section>
      )}
    </div>
  );
}
