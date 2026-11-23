"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const FAQS = [
  {
    q: "How does FirstFix prevent fake or placeholder photo uploads?",
    a: "Every photo check requires authentic image verification. The system validates magic bytes, enforces a 5MB size ceiling, generates tamper-evident immutable storage keys, and completely rejects placeholder URLs (such as seed:// links) from passing the server gate.",
  },
  {
    q: "Does the field installer app work in basements with poor cellular reception?",
    a: "Yes. The FirstFix field interface is built as an offline-first PWA. All check inputs and temperature readings persist to local device storage instantaneously. As soon as the technician reconnects to cellular data, all unsubmitted drafts sync seamlessly.",
  },
  {
    q: "Can our operations team customize inspection tolerances per heat pump model?",
    a: "Absolutely. Inspection checklists adapt by job type (Survey, Installation, Commissioning) with configurable target ranges for flow temperatures, hydraulic system pressure, and required photo angles.",
  },
  {
    q: "How do subcontractor scorecards improve installation quality?",
    a: "Instead of subjective opinions, operations managers receive objective, verifiable First-Time-Fix percentages and callback cost shares for every subcontracted crew. This transparency aligns incentives and eliminates recurring installation defects.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-4">
      <div className="text-center max-w-xl mx-auto mb-6">
        <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">Clear Answers</span>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Frequently asked questions</h2>
        <p className="mt-1 text-xs text-slate-500">Everything you need to know about implementing the FirstFix quality gate.</p>
      </div>

      <div className="max-w-3xl mx-auto space-y-3">
        {FAQS.map((faq, i) => {
          const isOpen = openIndex === i;
          return (
            <div
              key={i}
              className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 sm:p-5 shadow-2xs transition-all hover:border-slate-300"
            >
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 text-left font-bold text-slate-900 text-sm sm:text-base focus:outline-none cursor-pointer"
              >
                <span>{faq.q}</span>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600 transition-all duration-200 ${isOpen ? "rotate-180 bg-emerald-100 text-emerald-800" : ""}`}>
                  <ChevronDown className="h-4 w-4" />
                </span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {faq.a}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
