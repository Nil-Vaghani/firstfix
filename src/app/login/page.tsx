import { Suspense } from "react";
import type { Metadata } from "next";
import { isDemoMode } from "@/lib/demo-seed";
import { LoginForm } from "@/features/auth/components/LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your FirstFix operations or field installer workspace.",
};

export default function LoginPage() {
  const showDemoAccounts = isDemoMode();

  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-md py-12 text-center text-sm text-body">
          Loading sign-in form…
        </div>
      }
    >
      <LoginForm showDemoAccounts={showDemoAccounts} />
    </Suspense>
  );
}
