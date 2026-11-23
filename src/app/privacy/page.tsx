import Link from "next/link";
import { Card } from "@/components/ui/Card";

export const metadata = {
  title: "Privacy Policy | FirstFix",
  description: "Privacy policy and GDPR data handling disclosures for FirstFix heat pump quality management.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="font-medium hover:text-slate-900 transition-colors">
          Home
        </Link>
        <span className="text-slate-300" aria-hidden="true">/</span>
        <span className="font-semibold text-slate-900" aria-current="page">
          Privacy Policy
        </span>
      </nav>

      <Card className="p-6 sm:p-8 space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">Data Protection & GDPR</span>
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
            <li><strong className="text-slate-800">Security & Operational Logs:</strong> Obfuscated client IP addresses, session tokens (SameSite=Strict, Secure cookies), brute-force throttling counters, and sanitized audit trails.</li>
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
          <h2 className="text-base font-bold text-slate-900">5. Data Retention & Tenant Isolation</h2>
          <p>
            Every database query is strictly isolated by organization tenant keys. Stale drafts and abandoned photo uploads are systematically purged by automated maintenance reconcilers.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">6. User Rights (Arts. 15–22 GDPR)</h2>
          <p>
            Authorized users and property operators have the right to request access, rectification, erasure, or export of their data at any time. Inquiries may be directed to your organization administrator or our data protection contact at <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">privacy@firstfix.internal</code>.
          </p>
        </section>
      </Card>
    </div>
  );
}
