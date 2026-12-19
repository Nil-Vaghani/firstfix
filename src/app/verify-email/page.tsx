import { Suspense } from "react";
import type { Metadata } from "next";
import { VerifyEmailClient } from "@/features/auth/components/VerifyEmailClient";

export const metadata: Metadata = {
  title: "Verify Email",
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-md py-12 text-center text-sm text-body">
          Loading email verification…
        </div>
      }
    >
      <VerifyEmailClient />
    </Suspense>
  );
}
