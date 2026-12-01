import type { Metadata } from "next";
import { PolicyPage, SupportEmail } from "@/components/PolicyPage";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Refunds and cancellation" };

export default function RefundsPage() {
  return (
    <PolicyPage title="Refunds and cancellation">
      <h2>Cancelling</h2>
      <p>
        You can cancel a paid plan at any time from Account settings, then Manage billing. Cancelling stops future
        renewals. You keep your paid plan until the end of the period you&apos;ve already paid for, then your account
        moves to the free Student plan. Your saved projects stay in your account.
      </p>

      <h2>Refunds</h2>
      <p>
        Monthly payments aren&apos;t refunded for the part of a period you&apos;ve already started, except where the
        law requires it. If you were charged by mistake, charged twice, or couldn&apos;t use {SITE.name} because of a
        problem on our side, contact <SupportEmail /> within 14 days of the charge and we&apos;ll put it right,
        including a refund where appropriate.
      </p>

      <h2>Failed payments</h2>
      <p>
        If a renewal payment fails, Stripe retries it and you keep access in the meantime. Update your card in Manage
        billing. If the payment can&apos;t be collected, the subscription ends and your account returns to the Student
        plan.
      </p>
    </PolicyPage>
  );
}
