"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PlanId } from "@/lib/plans";

/**
 * Asks the server for a Stripe-hosted page and follows the URL it returns:
 * checkout for an upgrade, or the customer portal to manage billing.
 */
function useStripeRedirect(endpoint: string, body?: object) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function go() {
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (response.status === 401) {
        router.push("/login?next=/account");
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.url !== "string") {
        setError(data.error ?? "Couldn't reach Stripe. Please try again.");
        setPending(false);
        router.refresh();
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Couldn't reach Matric. Check your connection and try again.");
      setPending(false);
    }
  }

  return { pending, error, go };
}

export function UpgradeButton({ plan, label, primary }: { plan: PlanId; label: string; primary?: boolean }) {
  const { pending, error, go } = useStripeRedirect("/api/checkout", { plan });
  return (
    <>
      <button className={primary ? "btn block" : "btn ghost block"} type="button" onClick={go} disabled={pending}>
        {pending ? "Opening checkout…" : label}
      </button>
      {error && (
        <p className="field-error" role="alert" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
    </>
  );
}

export function ManageBillingButton() {
  const { pending, error, go } = useStripeRedirect("/api/billing/portal");
  return (
    <>
      <button className="btn" type="button" onClick={go} disabled={pending}>
        {pending ? "Opening billing…" : "Manage billing"}
      </button>
      {error && (
        <p className="field-error" role="alert" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
    </>
  );
}
