"use client";

import { useState } from "react";
import { getContactEmail } from "@/lib/contact";

export function RequestPilot({
  contactEmail: explicitEmail,
}: {
  contactEmail?: string | null;
}) {
  const contactEmail = explicitEmail ?? getContactEmail();
  const [submitted, setSubmitted] = useState(false);

  if (!contactEmail) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim();
    const company = (form.elements.namedItem("company") as HTMLInputElement).value.trim();
    const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
    const subject = encodeURIComponent("FirstFix pilot request");
    const body = encodeURIComponent(
      `Name: ${name}\nCompany: ${company}\nEmail: ${email}\n\nI would like to run a FirstFix pilot on my next heat-pump rollout.`
    );
    window.location.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="rounded-xl border border-border-hairline bg-surface-subtle p-6">
        <h3 className="text-lg font-heading font-semibold text-ink">Pilot request ready</h3>
        <p className="mt-2 text-sm text-body">
          Your email client should open with a pre-filled request to{" "}
          <a href={`mailto:${contactEmail}`} className="font-semibold text-brand-navy underline">
            {contactEmail}
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="pilot-name" className="mb-1.5 block text-sm font-semibold text-ink">
            Name
          </label>
          <input
            id="pilot-name"
            name="name"
            type="text"
            required
            className="min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
        </div>
        <div>
          <label htmlFor="pilot-company" className="mb-1.5 block text-sm font-semibold text-ink">
            Company
          </label>
          <input
            id="pilot-company"
            name="company"
            type="text"
            required
            className="min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
        </div>
        <div>
          <label htmlFor="pilot-email" className="mb-1.5 block text-sm font-semibold text-ink">
            Work email
          </label>
          <input
            id="pilot-email"
            name="email"
            type="email"
            required
            className="min-h-11 w-full rounded-lg border border-border-hairline bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
        >
          Send pilot request
        </button>
        <p className="text-[13px] text-body">
          Opens your email client (no backend storage).
        </p>
      </div>
    </form>
  );
}
