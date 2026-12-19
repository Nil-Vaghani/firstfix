import Link from "next/link";
import { Check } from "lucide-react";
import { brand } from "@/lib/brand";

export function LandingFooter({
  contactEmail,
  showPilotCta = true,
}: {
  contactEmail: string | null;
  showPilotCta?: boolean;
}) {
  return (
    <footer className="border-t border-border-hairline bg-surface-subtle text-body">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2.5 text-ink transition-opacity duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-navy text-white"
                aria-hidden="true"
              >
                <Check className="h-4 w-4" strokeWidth={3} />
              </span>
              <span className="font-heading text-base font-bold tracking-tight text-ink">
                {brand.name}
              </span>
            </Link>
            <p className="mt-2 text-sm leading-relaxed text-body">
              Contractor quality gate and commissioning scorecards for heat-pump rollouts.
            </p>
          </div>

          <div className="flex flex-wrap gap-10 sm:gap-16">
            <div>
              <h2 className="text-xs font-semibold tracking-wide text-ink">
                Product
              </h2>
              <ul className="mt-3 space-y-1 text-sm">
                <li>
                  <Link
                    href="/login?callbackUrl=%2Fops"
                    className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    Live Ops Demo
                  </Link>
                </li>
                <li>
                  <Link
                    href="/login?callbackUrl=%2Finstall"
                    className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    Installer App
                  </Link>
                </li>
                <li>
                  <Link
                    href="/login"
                    className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    Sign In
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold tracking-wide text-ink">
                Sections
              </h2>
              <ul className="mt-3 space-y-1 text-sm">
                <li>
                  <a
                    href="#how-it-works"
                    className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    How It Works
                  </a>
                </li>
                <li>
                  <a
                    href="#calculator"
                    className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    Savings Calculator
                  </a>
                </li>
                <li>
                  <a
                    href="#faq"
                    className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    FAQ
                  </a>
                </li>
                {showPilotCta && (
                  <li>
                    <a
                      href="#pilot"
                      className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      Request a Pilot
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-hairline py-5 text-xs text-muted">
          <p className="tabular-nums">© 2026 {brand.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-6">
            <Link
              href="/privacy"
              className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              Terms &amp; Legal Notice
            </Link>
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="ff-footer-nudge -mx-2 inline-flex min-h-11 items-center rounded-md px-2 py-1 text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {contactEmail}
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
