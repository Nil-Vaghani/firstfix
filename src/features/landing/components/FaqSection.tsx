"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "How does FirstFix prevent fake or placeholder photo uploads?",
    a: "Photos are validated and stored under unique server-generated keys. The server checks file magic bytes, enforces a 5 MB size limit, and rejects placeholder URLs at the verification gate.",
  },
  {
    q: "What happens if a required reading is out of range?",
    a: "The submission gate stays locked both in the installer app and in the server transaction. A crew cannot mark the job submitted until every required reading is within its target range and every required photo is confirmed.",
  },
  {
    q: "How do subcontractor scorecards help operations?",
    a: "Operations managers see First-Time-Fix percentages, repeat visit counts, and callback cost attribution up to date on every load per subcontracted crew, making it clear which partner or check type drives rework.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-[30px] leading-[38px] font-heading font-semibold tracking-tight text-ink">
          Frequently asked questions
        </h2>
        <p className="mt-2 text-base text-body">
          Answers on photo verification, the submission gate, and operations scorecards.
        </p>
      </div>

      <div className="divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface">
        {FAQS.map((faq, i) => {
          const isOpen = openIndex === i;
          const btnId = `faq-btn-${i}`;
          const panelId = `faq-panel-${i}`;
          return (
            <div key={faq.q}>
              <button
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : i)}
                className="flex min-h-11 w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <span>{faq.q}</span>
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-transform duration-150 ${
                    isOpen
                      ? "border-brand-navy bg-brand-navy text-white rotate-180"
                      : "border-border-hairline bg-surface text-ink"
                  }`}
                  aria-hidden="true"
                >
                  <ChevronDown className="h-4 w-4" />
                </span>
              </button>
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                hidden={!isOpen}
                className="px-5 pb-5 text-sm leading-relaxed text-body"
              >
                {faq.a}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
