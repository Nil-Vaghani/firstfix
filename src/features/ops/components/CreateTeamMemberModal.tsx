"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, X } from "lucide-react";
import { createTeamMember, type AssignableTeamRole } from "@/app/actions";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { Button } from "@/components/ui/Button";

export function CreateTeamMemberModal() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [createdName, setCreatedName] = useState<string | null>(null);

  const [formData, setFormData] = useState<{
    name: string;
    email: string;
    password: string;
    role: AssignableTeamRole;
  }>({
    name: "",
    email: "",
    password: "",
    role: "INSTALLER",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedName(null);

    if (formData.name.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (formData.password.length < 10) {
      setError("Password must be at least 10 characters (uppercase, lowercase, number, special character).");
      return;
    }

    start(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setError("Security session expired. Please reload and try again.");
        return;
      }

      const res = await createTeamMember(formData, csrfToken);
      if (!res.success) {
        setError(res.message || "Failed to add team member.");
        return;
      }

      setCreatedName(res.data.name);
      setFormData({ name: "", email: "", password: "", role: "INSTALLER" });
      setIsOpen(false);
      router.refresh();
    });
  };

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError(null);
          setIsOpen(true);
        }}
        className="font-semibold inline-flex items-center gap-1.5"
      >
        <UserPlus className="h-4 w-4 text-body" aria-hidden="true" />
        <span>Add Team Member</span>
      </Button>

      {createdName && (
        <span role="status" className="text-xs font-semibold text-pass-green">
          Added {createdName}
        </span>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title-team-member"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border-hairline bg-surface p-6 shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-hairline pb-3">
              <div>
                <h3 id="modal-title-team-member" className="text-lg font-bold text-ink">
                  Add Team Member
                </h3>
                <p className="text-xs text-body">
                  Create a field installer or operations login for your organization.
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
              <div role="alert" className="mt-4 rounded-xl border border-danger-border bg-danger-bg p-3 text-xs font-semibold text-rework-rose">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="member-role" className="block text-xs font-semibold uppercase tracking-wider text-body mb-1.5">
                  Role
                </label>
                <select
                  id="member-role"
                  value={formData.role}
                  onChange={(e) => setFormData((p) => ({ ...p, role: e.target.value as AssignableTeamRole }))}
                  className="w-full min-h-11 rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                >
                  <option value="INSTALLER">Field Installer (/install)</option>
                  <option value="OPS">Operations Manager (/ops)</option>
                  <option value="SUBCONTRACTOR_MANAGER">Subcontractor Manager (/install)</option>
                </select>
              </div>

              <div>
                <label htmlFor="member-name" className="block text-xs font-semibold uppercase tracking-wider text-body mb-1.5">
                  Full name
                </label>
                <input
                  id="member-name"
                  type="text"
                  required
                  placeholder="e.g. Jordan Taylor"
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  className="w-full min-h-11 rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                />
              </div>

              <div>
                <label htmlFor="member-email" className="block text-xs font-semibold uppercase tracking-wider text-body mb-1.5">
                  Work email
                </label>
                <input
                  id="member-email"
                  type="email"
                  required
                  placeholder="installer@company.com"
                  value={formData.email}
                  onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                  className="w-full min-h-11 rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                />
              </div>

              <div>
                <label htmlFor="member-password" className="block text-xs font-semibold uppercase tracking-wider text-body mb-1.5">
                  Initial password
                </label>
                <input
                  id="member-password"
                  type="password"
                  required
                  placeholder="10+ chars, upper/lower/number/symbol"
                  value={formData.password}
                  onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                  className="w-full min-h-11 rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-border-hairline pt-4">
                <Button type="button" variant="secondary" onClick={() => setIsOpen(false)} disabled={pending}>
                  Cancel
                </Button>
                <Button type="submit" loading={pending} disabled={pending}>
                  Create Account
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
