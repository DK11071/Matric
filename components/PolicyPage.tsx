import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SITE } from "@/lib/site";

export function SupportEmail() {
  return SITE.supportEmail ? (
    <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>
  ) : (
    <Link href="/contact">the contact page</Link>
  );
}

export function PolicyPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <SiteHeader sections={false} />
      <main className="wrap policy">
        {!SITE.policiesApproved && (
          <p className="notice" role="note">
            <strong>Draft.</strong> This page is awaiting review and may change before Matric takes payments.
          </p>
        )}
        <h1>{title}</h1>
        <p className="label">Last updated {SITE.policiesUpdated}</p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
