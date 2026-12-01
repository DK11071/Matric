import type { Metadata } from "next";
import { PolicyPage } from "@/components/PolicyPage";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <PolicyPage title="Contact">
      <p>
        {SITE.name} is built and operated by {SITE.operator}. For questions about your account, billing, refunds or
        your data, email:
      </p>
      {SITE.supportEmail ? (
        <p className="recommended-name">
          <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>
        </p>
      ) : (
        <p className="form-error">A support email address hasn&apos;t been set up yet.</p>
      )}
      <p>We aim to reply within two business days. Include the email address on your account so we can find it.</p>
    </PolicyPage>
  );
}
