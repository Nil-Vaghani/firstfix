"use client";

import { useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { getContactEmail } from "@/lib/contact";
import { Button } from "@/components/ui/Button";

const VOLUME_OPTIONS = [
  "10–50 installs / month",
  "51–150 installs / month",
  "151–350 installs / month",
  "350+ installs / month",
] as const;

const pilotSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  workEmail: z.string().trim().email("Enter a valid work email address."),
  companyName: z.string().trim().min(2, "Enter your company name."),
  monthlyVolume: z.enum(VOLUME_OPTIONS),
  notes: z.string().trim().max(600, "Notes must be 600 characters or fewer.").optional(),
});

type PilotFieldErrors = Partial<Record<keyof z.infer<typeof pilotSchema>, string>>;

interface SubmittedPilot {
  fullName: string;
  workEmail: string;
  companyName: string;
  monthlyVolume: string;
  mailtoHref: string | null;
}

export function RequestPilot({
  contactEmail: explicitEmail,
}: {
  contactEmail?: string | null;
}) {
  const contactEmail = explicitEmail === undefined ? getContactEmail() : explicitEmail;

  const [fullName, setFullName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [monthlyVolume, setMonthlyVolume] = useState<(typeof VOLUME_OPTIONS)[number]>(
    VOLUME_OPTIONS[1]
  );
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<PilotFieldErrors>({});
  const [submitted, setSubmitted] = useState<SubmittedPilot | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!contactEmail) {
      return;
    }

    const parsed = pilotSchema.safeParse({
      fullName,
      workEmail,
      companyName,
      monthlyVolume,
      notes: notes.trim() || undefined,
    });

    if (!parsed.success) {
      const nextErrors: PilotFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof z.infer<typeof pilotSchema> | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const data = parsed.data;

    let mailtoHref: string | null = null;
    if (contactEmail) {
      const subject = encodeURIComponent(`FirstFix Pilot Request — ${data.companyName}`);
      const bodyLines = [
        `Name: ${data.fullName}`,
        `Work Email: ${data.workEmail}`,
        `Company: ${data.companyName}`,
        `Monthly Install Volume: ${data.monthlyVolume}`,
      ];
      if (data.notes) {
        bodyLines.push(`Notes: ${data.notes}`);
      }
      mailtoHref = `mailto:${contactEmail}?subject=${subject}&body=${encodeURIComponent(
        bodyLines.join("\n")
      )}`;
      window.location.href = mailtoHref;
    }

    setSubmitted({
      fullName: data.fullName,
      workEmail: data.workEmail,
      companyName: data.companyName,
      monthlyVolume: data.monthlyVolume,
      mailtoHref,
    });
  };

  if (!contactEmail) {
    return (
      <div className="rounded-xl border border-border-hairline bg-surface-subtle p-6 sm:p-8 space-y-3">
        <h3 className="font-heading text-lg font-semibold text-ink">
          Pilot email not configured
        </h3>
        <p className="text-sm leading-relaxed text-body">
          No contact email is configured on this instance (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">NEXT_PUBLIC_CONTACT_EMAIL</code> is unset). Nothing can be submitted from this form—contact your instance administrator directly or sign in to explore the workspace.
        </p>
        <div className="pt-2">
          <Link
            href="/login?callbackUrl=%2Fops"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div
        role="status"
        className="ff-fade-in-240 rounded-xl border border-success-border bg-success-bg p-6 sm:p-8"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-pass-green"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-heading text-xl font-semibold text-pass-green">
              Pilot brief prepared for {submitted.companyName}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              {submitted.mailtoHref
                ? "Your email client should open with a pre-filled pilot summary. You can also reopen the draft below or explore the live environment right away."
                : "Your pilot details are validated and ready. You can explore the full operations and installer workflow immediately in the live demo."}
            </p>
            <dl className="mt-4 grid gap-2 border-t border-success-border pt-4 text-xs text-ink sm:grid-cols-2">
              <div>
                <dt className="text-muted">Contact</dt>
                <dd className="font-semibold">
                  {submitted.fullName} ({submitted.workEmail})
                </dd>
              </div>
              <div>
                <dt className="text-muted">Rollout volume</dt>
                <dd className="font-semibold tabular-nums">{submitted.monthlyVolume}</dd>
              </div>
            </dl>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {submitted.mailtoHref && contactEmail && (
                <a
                  href={submitted.mailtoHref}
                  className="ff-gate-btn inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-5 text-sm font-semibold text-white transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:bg-slate-800 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
                >
                  Open email draft to {contactEmail}
                </a>
              )}
              <Link
                href="/login?callbackUrl=%2Fops"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-hairline bg-surface px-5 text-sm font-semibold text-ink transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:bg-surface-subtle active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
              >
                Try the live demo
              </Link>
              <button
                type="button"
                onClick={() => setSubmitted(null)}
                className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-body transition-opacity duration-150 hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
              >
                Edit details
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const inputBase =
    "mt-1.5 min-h-11 w-full rounded-lg border bg-surface px-3.5 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1";

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="rounded-xl border border-border-hairline bg-surface-subtle p-6 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm motion-reduce:transition-none motion-reduce:transform-none sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pilot-full-name" className="block text-sm font-semibold text-ink">
            Full Name
          </label>
          <input
            id="pilot-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? "pilot-full-name-error" : undefined}
            className={`${inputBase} ${
              errors.fullName ? "border-rework-rose" : "border-border-hairline"
            }`}
          />
          {errors.fullName && (
            <p id="pilot-full-name-error" role="alert" className="mt-1.5 text-xs font-medium text-rework-rose">
              {errors.fullName}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="pilot-work-email" className="block text-sm font-semibold text-ink">
            Work Email
          </label>
          <input
            id="pilot-work-email"
            name="workEmail"
            type="email"
            autoComplete="email"
            value={workEmail}
            onChange={(e) => setWorkEmail(e.target.value)}
            aria-invalid={Boolean(errors.workEmail)}
            aria-describedby={errors.workEmail ? "pilot-work-email-error" : undefined}
            className={`${inputBase} ${
              errors.workEmail ? "border-rework-rose" : "border-border-hairline"
            }`}
          />
          {errors.workEmail && (
            <p id="pilot-work-email-error" role="alert" className="mt-1.5 text-xs font-medium text-rework-rose">
              {errors.workEmail}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="pilot-company-name" className="block text-sm font-semibold text-ink">
            Company Name
          </label>
          <input
            id="pilot-company-name"
            name="companyName"
            type="text"
            autoComplete="organization"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            aria-invalid={Boolean(errors.companyName)}
            aria-describedby={errors.companyName ? "pilot-company-name-error" : undefined}
            className={`${inputBase} ${
              errors.companyName ? "border-rework-rose" : "border-border-hairline"
            }`}
          />
          {errors.companyName && (
            <p id="pilot-company-name-error" role="alert" className="mt-1.5 text-xs font-medium text-rework-rose">
              {errors.companyName}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="pilot-monthly-volume" className="block text-sm font-semibold text-ink">
            Monthly Install Volume
          </label>
          <select
            id="pilot-monthly-volume"
            name="monthlyVolume"
            value={monthlyVolume}
            onChange={(e) =>
              setMonthlyVolume(e.target.value as (typeof VOLUME_OPTIONS)[number])
            }
            className={`${inputBase} border-border-hairline`}
          >
            {VOLUME_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="pilot-notes" className="block text-sm font-semibold text-ink">
          Optional Notes{" "}
          <span className="font-normal text-muted">(subcontractor regions, target checks)</span>
        </label>
        <textarea
          id="pilot-notes"
          name="notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          aria-invalid={Boolean(errors.notes)}
          aria-describedby={errors.notes ? "pilot-notes-error" : undefined}
          className={`mt-1.5 w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 ${
            errors.notes ? "border-rework-rose" : "border-border-hairline"
          }`}
        />
        {errors.notes && (
          <p id="pilot-notes-error" role="alert" className="mt-1.5 text-xs font-medium text-rework-rose">
            {errors.notes}
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <Button
          type="submit"
          variant="primary"
          size="field"
          className="w-full ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none sm:w-auto"
        >
          Request a pilot
        </Button>
        <p className="text-xs text-muted">
          {contactEmail
            ? `Opens a pre-addressed email draft to ${contactEmail}.`
            : "Pilot details are validated locally."}
        </p>
      </div>
    </form>
  );
}
