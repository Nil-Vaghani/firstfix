"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, X } from "lucide-react";
import { createSubcontractor } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { Button } from "@/components/ui/Button";

export function CreateSubcontractorModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    region: "",
    contactName: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const name = formData.name.trim();
    const region = formData.region.trim();
    const contactName = formData.contactName.trim();

    if (!name || name.length < 2) {
      setError("Please provide a valid company name (at least 2 characters).");
      return;
    }
    if (!region || region.length < 2) {
      setError("Please specify the operating region or territory.");
      return;
    }
    if (!contactName || contactName.length < 2) {
      setError("Please provide the primary contact person's name.");
      return;
    }

    start(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setError("Security session expired. Please refresh the page.");
        return;
      }

      const res = await createSubcontractor(
        {
          name,
          region,
          contactName,
        },
        csrfToken
      );

      if (!res.success) {
        setError(res.message || "Failed to create subcontractor");
        return;
      }

      setIsOpen(false);
      setFormData({
        name: "",
        region: "",
        contactName: "",
      });
    });
  };

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => setIsOpen(true)}
        className="font-semibold text-slate-700 hover:text-slate-900 border-slate-300 py-1.5 px-3 text-xs inline-flex items-center gap-1"
      >
        <Plus className="h-3.5 w-3.5 text-slate-500" /> Add Subcontractor
      </Button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title-subcontractor"
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 id="modal-title-subcontractor" className="text-lg font-bold text-slate-900">
                    Register Partner Subcontractor
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add an installation partner to your organization&apos;s network.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="sub-name" className="block text-xs font-semibold text-slate-700">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="sub-name"
                  type="text"
                  required
                  placeholder="e.g. ThermaTech GmbH"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                />
              </div>

              <div>
                <label htmlFor="sub-region" className="block text-xs font-semibold text-slate-700">
                  Operating Region / Territory <span className="text-rose-500">*</span>
                </label>
                <input
                  id="sub-region"
                  type="text"
                  required
                  placeholder="e.g. Berlin / Brandenburg"
                  value={formData.region}
                  onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                />
              </div>

              <div>
                <label htmlFor="sub-contact" className="block text-xs font-semibold text-slate-700">
                  Primary Contact Person <span className="text-rose-500">*</span>
                </label>
                <input
                  id="sub-contact"
                  type="text"
                  required
                  placeholder="e.g. Klaus Weber"
                  value={formData.contactName}
                  onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsOpen(false)}
                  disabled={pending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={pending}
                >
                  Save Partner
                </Button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  </>
);
}
