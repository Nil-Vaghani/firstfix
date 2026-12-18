import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { getLegalConfig } from "@/lib/legal";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Terms of Service & Legal Notice | FirstFix",
  description: "Terms of service, usage guidelines, and legal disclosures for FirstFix quality management.",
};

export default function TermsPage() {
  const legal = getLegalConfig();

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="font-medium hover:text-slate-900 transition-colors">
          Home
        </Link>
        <span className="text-muted" aria-hidden="true">/</span>
        <span className="font-semibold text-slate-900" aria-current="page">
          Terms & Legal Notice
        </span>
      </nav>

      <Card className="p-6 sm:p-8 space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Legal Disclosures & Terms</span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Terms of Service & Legal Notice</h1>
          <p className="mt-2 text-sm text-slate-500">Last updated: November 2026 · Global Edition</p>
        </div>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">Operator &amp; Legal Disclosures</h2>
          {legal.entityName || legal.address || legal.legalEmail ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5 text-slate-600">
              {legal.entityName && (
                <p><strong className="text-slate-800">{legal.entityName}</strong></p>
              )}
              {legal.address && <p>{legal.address}</p>}
              {legal.legalEmail && (
                <p>
                  Legal Contact:{" "}
                  <a href={`mailto:${legal.legalEmail}`} className="font-semibold text-slate-800 underline">
                    {legal.legalEmail}
                  </a>
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Operator legal entity and contact details are not configured on this instance. Set <code className="font-mono">NEXT_PUBLIC_LEGAL_ENTITY_NAME</code>, <code className="font-mono">NEXT_PUBLIC_LEGAL_ADDRESS</code>, and <code className="font-mono">NEXT_PUBLIC_LEGAL_EMAIL</code> in your environment.
            </div>
          )}
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">1. Scope of Service</h2>
          <p>
            FirstFix provides software-as-a-service (SaaS) tools designed for heating installation companies, heat-pump OEMs, and operations managers. Our platform coordinates job dispatches, enforces quality verification gates, and tracks rework metrics to optimize first-time-fix rates.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">2. Field Verification & Accuracy Obligations</h2>
          <p>
            Field installers and partner subcontractors agree to submit authentic, real-time photographic evidence and accurate meter readings. Submitting placeholder imagery or falsified readings violates platform policies and may lead to suspension of partner dispatch access.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">3. Verification Gate and Contractor Responsibility</h2>
          <p>
            FirstFix provides systematic automated validation against target ranges (e.g., pressure, temperature, glycol ratio). Approval through the FirstFix verification gate serves as an operational quality audit and does not relieve certified contractors from their professional liabilities under trade guild regulations.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">4. Account Security & Access Credentials</h2>
          <p>
            Users must maintain the confidentiality of their credentials. Multi-tenant isolation is enforced server-side; any unauthorized attempt to access cross-organizational data or probe system endpoints is strictly prohibited.
          </p>
        </section>
      </Card>
    </div>
  );
}
