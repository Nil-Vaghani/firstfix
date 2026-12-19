import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/db";
import { isPublicRegistrationAllowed, isPublicRegistrationUnconditionallyOpen } from "@/lib/env";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Organization",
  description: "Set up your FirstFix contractor workspace.",
};

export default async function RegisterPage() {
  let allowed = isPublicRegistrationUnconditionallyOpen();
  if (!allowed) {
    const orgCount = await prisma.organization.count();
    allowed = isPublicRegistrationAllowed(orgCount);
  }

  if (!allowed) {
    return (
      <div className="mx-auto w-full max-w-md py-12">
        <div className="rounded-2xl border border-border-hairline bg-surface p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-ink">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Registration is closed
          </h1>
          <p className="text-sm text-body">
            Public organization sign-up is disabled on this instance. Ask your organization administrator to invite you.
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <RegisterForm />;
}
