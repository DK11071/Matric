import type { Metadata } from "next";
import { PolicyPage, SupportEmail } from "@/components/PolicyPage";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <PolicyPage title="Privacy policy">
      <p>
        This policy explains what {SITE.name} collects, why, and who processes it. {SITE.name} is operated by{" "}
        {SITE.operator}.
      </p>

      <h2>What we collect</h2>
      <ul className="bullets">
        <li><strong>Account details:</strong> your name, email address and a hashed (not readable) version of your password.</li>
        <li>
          <strong>Sign-in sessions:</strong> a session record with the time, your IP address and browser details, used
          to keep you logged in and protect your account.
        </li>
        <li>
          <strong>Your projects:</strong> the design briefs and details you enter, the reports generated for them, and
          the AI token usage and estimated cost of each analysis.
        </li>
        <li>
          <strong>Billing status:</strong> your plan, subscription status, renewal date and Stripe customer and
          subscription IDs. We don&apos;t receive or store your card number.
        </li>
      </ul>

      <h2>How we use it</h2>
      <p>
        To run your account, generate and save your reports, enforce plan allowances, process subscriptions, keep the
        service secure, and understand our running costs. We don&apos;t sell your data or use it for advertising.
      </p>

      <h2>Who processes it</h2>
      <ul className="bullets">
        <li><strong>Anthropic</strong> processes your briefs to generate analyses through its API.</li>
        <li><strong>Stripe</strong> handles checkout, payments, invoices and the billing portal.</li>
        <li><strong>Neon</strong> hosts our database (United States, East).</li>
        <li><strong>Vercel</strong> hosts the website and processes requests to it.</li>
      </ul>
      <p>Each processes data under its own terms and privacy policy.</p>

      <h2>Cookies</h2>
      <p>
        We use one essential cookie to keep you signed in. We don&apos;t use advertising or analytics cookies. Stripe
        sets its own cookies on its checkout and billing pages.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your account and projects until you delete them or ask us to delete your account. You can delete
        individual projects yourself. Payment records are kept by Stripe as required for tax and accounting.
      </p>

      <h2>Your choices</h2>
      <p>
        You can update your name in Account settings and delete projects at any time. To get a copy of your data or
        have your account deleted, contact <SupportEmail />.
      </p>

      <h2>Changes</h2>
      <p>We&apos;ll post changes on this page and update the date above.</p>
    </PolicyPage>
  );
}
