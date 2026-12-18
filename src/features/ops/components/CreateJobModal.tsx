"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { createJob } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { Button } from "@/components/ui/Button";

interface SubcontractorOption {
  id: string;
  name: string;
  region: string;
}

export interface InstallerOption {
  id: string;
  name: string;
}

interface CreateJobModalProps {
  subcontractors: SubcontractorOption[];
  installers?: InstallerOption[];
}

export function CreateJobModal({ subcontractors, installers = [] }: CreateJobModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState(() => {
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    return {
      type: "INSTALL",
      scheduledDate: tomorrowDate.toISOString().split("T")[0],
      installerId: installers[0]?.id || "",
      installerName: installers[0]?.name || "",
      subcontractorId: subcontractors[0]?.id || "",
      buildingStreet: "",
      buildingCity: "",
      buildingPostalCode: "",
      buildingUnits: "1",
      buildingHeatingType: "Gas heating (existing)",
    };
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.buildingStreet.trim() || !formData.buildingCity.trim() || !formData.buildingPostalCode.trim()) {
      setError("Please complete the building street, city, and postal code.");
      return;
    }
    if (!formData.installerName.trim()) {
      setError("Please specify the assigned field installer name.");
      return;
    }
    if (!formData.subcontractorId) {
      setError("Please select a partner subcontractor.");
      return;
    }

    start(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setError("Security token expired. Please reload and try again.");
        return;
      }

      const res = await createJob(
        {
          ...formData,
          installerId: formData.installerId || undefined,
          buildingUnits: parseInt(formData.buildingUnits) || 1,
        },
        csrfToken
      );

      if (res.success) {
        setIsOpen(false);
      } else {
        setError(res.message || "Failed to create job.");
      }
    });
  };

  return (
    <>
      <Button
        variant="primary"
        onClick={() => setIsOpen(true)}
        className="font-semibold inline-flex items-center gap-1.5"
      >
        <Plus className="h-4 w-4" />
        <span>Create New Job</span>
      </Button>

        {isOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-job-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
            onClick={() => setIsOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-2xl border border-border-hairline bg-surface p-6 shadow-[var(--shadow-popover)] sm:p-7 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 id="create-job-title" className="text-lg font-bold text-slate-900 tracking-tight">
                    Dispatch New Installation Job
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Assign site checks and partner crew with enforced quality gate
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-body hover:bg-slate-100 hover:text-ink transition-colors cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

            {error && (
              <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Job Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "INSTALL", label: "Installation" },
                    { id: "COMMISSION", label: "Commissioning" },
                    { id: "SURVEY", label: "Site Survey" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, type: t.id }))}
                      className={`min-h-10 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        formData.type === t.id
                          ? "border-brand-navy bg-brand-navy text-white"
                          : "border-border-hairline bg-surface text-ink hover:bg-slate-50"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="job-sub" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Subcontractor
                  </label>
                  <select
                    id="job-sub"
                    value={formData.subcontractorId}
                    onChange={(e) => setFormData((p) => ({ ...p, subcontractorId: e.target.value }))}
                    className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                    required
                  >
                    {subcontractors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="job-installer" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Lead Installer
                  </label>
                  {installers.length > 0 ? (
                    <select
                      id="job-installer"
                      value={formData.installerId}
                      onChange={(e) => {
                        const selected = installers.find((inst) => inst.id === e.target.value);
                        setFormData((p) => ({
                          ...p,
                          installerId: selected?.id || "",
                          installerName: selected?.name || "",
                        }));
                      }}
                      className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                      required
                    >
                      {installers.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="job-installer"
                      type="text"
                      value={formData.installerName}
                      onChange={(e) => setFormData((p) => ({ ...p, installerName: e.target.value }))}
                      placeholder="e.g. Marcus Weber"
                      className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                      required
                    />
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="job-street" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Building Street &amp; House Number
                </label>
                <input
                  id="job-street"
                  type="text"
                  value={formData.buildingStreet}
                  onChange={(e) => setFormData((p) => ({ ...p, buildingStreet: e.target.value }))}
                  placeholder="e.g. 100 Metro Parkway"
                  className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="job-postal" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Postal Code
                  </label>
                  <input
                    id="job-postal"
                    type="text"
                    value={formData.buildingPostalCode}
                    onChange={(e) => setFormData((p) => ({ ...p, buildingPostalCode: e.target.value }))}
                    placeholder="e.g. 94105"
                    className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="job-city" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    City
                  </label>
                  <input
                    id="job-city"
                    type="text"
                    value={formData.buildingCity}
                    onChange={(e) => setFormData((p) => ({ ...p, buildingCity: e.target.value }))}
                    placeholder="e.g. San Francisco"
                    className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="job-units" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Residential Units
                  </label>
                  <input
                    id="job-units"
                    type="number"
                    min="1"
                    value={formData.buildingUnits}
                    onChange={(e) => setFormData((p) => ({ ...p, buildingUnits: e.target.value }))}
                    className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                  />
                </div>

                <div>
                  <label htmlFor="job-date" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Scheduled Date
                  </label>
                  <input
                    id="job-date"
                    type="date"
                    value={formData.scheduledDate}
                    onChange={(e) => setFormData((p) => ({ ...p, scheduledDate: e.target.value }))}
                    className="w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                    required
                  />
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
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
                  disabled={pending}
                >
                  Dispatch &amp; Create Job
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
