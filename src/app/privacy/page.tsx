import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { getLegalConfig } from "@/lib/legal";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Privacy Policy | FirstFix",
  description: "Privacy policy and GDPR data handling disclosures for FirstFix heat pump quality management.",
};

export default function PrivacyPolicyPage() {
  const legal = getLegalConfig();

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="font-medium hover:text-slate-900 transition-colors">
          Home
        </Link>
        <span className="text-muted" aria-hidden="true">/</span>
        <span className="font-semibold text-slate-900" aria-current="page">
          Privacy Policy
        </span>
      </nav>

      <Card className="p-6 sm:p-8 space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Data Protection & GDPR</span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Privacy Policy</h1>
          <p className="mt-2 text-sm text-slate-500">Last updated: November 2026</p>
        </div>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">1. Data Controller & Scope</h2>
          <p>
            FirstFix provides a quality-management and verification gate SaaS platform for heating contractors, heat pump installers, and operations teams. This policy outlines how personal and technical data is processed in compliance with the EU General Data Protection Regulation (GDPR / DSGVO).
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">2. Categories of Processed Data</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
            <li><strong className="text-slate-800">Account & Authentication Data:</strong> User name, business email address, organization affiliation, role-based authorization scopes, and bcrypt-salted credential hashes.</li>
            <li><strong className="text-slate-800">Job & Property Records:</strong> Building addresses, heating circuit specifications, pipework metadata, unit counts, and assigned subcontractor partners.</li>
            <li><strong className="text-slate-800">Technical Quality Evidence:</strong> Manometer pressure readings, flow/return temperatures, hydraulic balancing confirmations, and equipment installation photographs.</li>
            <li><strong className="text-slate-800">Security &amp; Operational Logs:</strong> Client IP addresses (resolved from trusted proxy headers), HTTP-only session cookies (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">SameSite=Lax</code> for Auth.js JWT sessions, <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">SameSite=Strict</code> for CSRF tokens; <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">Secure</code> in production), brute-force throttling counters, and minimized audit trails.</li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">3. Purpose and Legal Basis (Art. 6 GDPR)</h2>
          <p>
            We process data exclusively for:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            <li>Fulfillment of service contracts with installation companies (Art. 6(1)(b) GDPR).</li>
            <li>Compliance with technical heating regulations (VDI 2035, EnSimiMaV) and warranty validation.</li>
            <li>Legitimate operational interest in preventing callback visits and system abuse (Art. 6(1)(f) GDPR).</li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">4. Secure Media Storage & Minimization</h2>
          <p>
            Photos submitted for verification gates undergo client-side dimension optimization and server-side magic-byte validation. Media files are stored in isolated encrypted object buckets and accessed only via short-lived, presigned URLs. Audit logs store metadata only; binary photo data is never stored in application database logs.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">5. Data Retention &amp; Tenant Isolation</h2>
          <p>
            Every database query is strictly isolated by organization tenant keys. Abandoned pending uploads are purged by the scheduled cleanup job. Confirmed photos and audit logs are retained indefinitely unless the instance operator configures <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">PHOTO_RETENTION_DAYS</code> or <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">AUDIT_LOG_RETENTION_DAYS</code>.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">6. User Rights (Arts. 15–22 GDPR)</h2>
          <p>
            Authenticated users can export their account data (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">GET /api/account/export</code>) or request account erasure/anonymization (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">POST /api/account/delete</code>), and organization administrators can delete their organization (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">POST /api/organization/delete</code>).
          </p>
          {legal.privacyEmail || legal.entityName ? (
            <p>
              Data protection inquiries{legal.entityName ? ` for ${legal.entityName}` : ""}:{" "}
              {legal.privacyEmail ? (
                <a href={`mailto:${legal.privacyEmail}`} className="font-semibold text-brand-navy underline">
                  {legal.privacyEmail}
                </a>
              ) : (
                "contact your organization administrator."
              )}
            </p>
          ) : (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Operator privacy contact details are not configured on this instance. Contact your organization or system administrator for data protection inquiries.
            </p>
          )}
        </section>
      </Card>
    </div>
  );
}
