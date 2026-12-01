import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Checkout cancelled" };

export default function CheckoutCancelledPage() {
  return (
    <div className="auth">
      <h1>Checkout cancelled</h1>
      <p>You weren&apos;t charged, and your plan hasn&apos;t changed. You can upgrade whenever you&apos;re ready.</p>
      <div className="form-actions">
        <Link className="btn" href="/account">Back to plans</Link>
        <Link className="btn ghost" href="/dashboard">Dashboard</Link>
      </div>
    </div>
  );
}
