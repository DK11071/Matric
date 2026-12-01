import type { Metadata } from "next";
import Link from "next/link";
import { NotConnectedNotice } from "@/components/NotConnectedNotice";
import { RefreshWhileRunning } from "@/components/ProjectActions";
import { requireUser } from "@/lib/auth";
import { confirmCheckout } from "@/lib/billing";

export const metadata: Metadata = { title: "Checkout complete" };

/**
 * Visiting this URL grants nothing by itself: the session id is checked with
 * Stripe, must belong to the signed-in user, and access comes from the
 * subscription Stripe reports.
 */
export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id: sessionId } = await searchParams;
  const state = await requireUser(`/billing/success${sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : ""}`);
  if (state.status !== "signed-in") return <NotConnectedNotice integration="auth" />;

  const result = sessionId ? await confirmCheckout(state.user, sessionId) : "not_found";

  return (
    <div className="auth">
      {result === "active" && (
        <>
          <h1>You&apos;re subscribed</h1>
          <p>Stripe has confirmed your payment, and your Designer plan is active now.</p>
          <div className="form-actions">
            <Link className="btn" href="/selections/new">Start an analysis</Link>
            <Link className="btn ghost" href="/account">View billing</Link>
          </div>
        </>
      )}
      {result === "processing" && (
        <>
          <RefreshWhileRunning />
          <h1>Confirming your payment</h1>
          <p>
            Stripe hasn&apos;t confirmed this payment yet. This page checks again every few seconds. Your plan changes
            only once the payment is confirmed.
          </p>
          <Link className="btn ghost" href="/account">Go to account</Link>
        </>
      )}
      {result === "not_found" && (
        <>
          <h1>Checkout not found</h1>
          <p>We couldn&apos;t match this checkout to your account, so nothing has changed.</p>
          <Link className="btn" href="/account">Go to account</Link>
        </>
      )}
    </div>
  );
}
