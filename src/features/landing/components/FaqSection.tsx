"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "How does FirstFix stop installers from submitting incomplete jobs?",
    a: "The submission gate is enforced in two places: live in the mobile installer view for instant feedback, and atomically on the server during job submission and operations review. Unstable connections or client workarounds cannot mark an incomplete job as submitted.",
  },
  {
    q: "How are uploaded commissioning photos validated?",
    a: "Photos upload directly under unique server-generated keys. The server inspects actual image file signatures (JPEG, PNG, WebP, HEIC), enforces a 5 MB size cap, and rejects placeholder or spoofed files at the verification gate.",
  },
  {
    q: "Which sensor readings are range-checked on-site?",
    a: "Each check defines explicit minimum and maximum tolerances—such as supply flow temperature (45.0–55.0 °C) and system pressure (1.0–2.0 bar). Readings outside the target band stay flagged and keep the submission gate locked until corrected on-site.",
  },
  {
    q: "What metrics appear on the operations dashboard and scorecards?",
    a: "Operations managers see live First-Time-Fix (FTF) percentages, avoidable repeat-visit counts, total callback cost attribution (using a $280 per repeat visit baseline), and subcontractor scorecards showing which partner or check type drives rework.",
  },
  {
    q: "When can teams print formal commissioning protocols?",
    a: "Print and export are strictly gated to jobs that are verified by operations or closed, with 100% of required checks passing. Incomplete or rework jobs block protocol printing, and verified jobs format cleanly for black-and-white A4 handover.",
  },
  {
    q: "How is subcontractor and company data kept separate?",
    a: "Every view and action is scoped strictly to your signed-in organization, ensuring operations leads and subcontractors only ever see jobs, buildings, scorecards, and photos belonging to their own company.",
  },
] as const;

export function FaqSection({ showPilotCta = true }: { showPilotCta?: boolean }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
      <div className="lg:col-span-4">
        <h2 className="font-heading text-[30px] leading-[38px] font-semibold tracking-tight text-ink">
          Frequently asked questions
        </h2>
        <p className="mt-3 text-base leading-relaxed text-body">
          Technical and operational details on the verification gate, photo validation, and A4 handover protocols.
        </p>
        {showPilotCta && (
          <p className="mt-4 text-sm text-body">
            Planning a regional rollout?{" "}
            <a
              href="#pilot"
              className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 transition-opacity duration-150 hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Request a pilot
            </a>
            .
          </p>
        )}
      </div>

      <div className="lg:col-span-8">
        <div className="divide-y divide-border-hairline border-y border-border-hairline">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            const btnId = `faq-trigger-${index}`;
            const panelId = `faq-panel-${index}`;

            return (
              <div key={faq.q}>
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex min-h-11 w-full items-center justify-between gap-4 py-5 text-left text-base font-semibold text-ink transition-opacity duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-body transition-transform duration-150 ease-[var(--ease-gate)] ${
                      isOpen ? "rotate-180 text-ink" : "rotate-0"
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    className="ff-fade-in-150 pb-5 pr-8 text-sm leading-relaxed text-body"
                  >
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
