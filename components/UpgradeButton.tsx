"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PlanId } from "@/lib/plans";

/** Starts Stripe checkout on the server and follows the URL it returns. */
export function UpgradeButton({ plan, label, primary }: { plan: PlanId; label: string; primary?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function startCheckout() {
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (response.status === 401) {
        router.push("/login?next=/account");
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok || typeof body.url !== "string") {
        setError(body.error ?? "Couldn't start checkout. Please try again.");
        setPending(false);
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError("Couldn't reach Matric. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <>
      <button className={primary ? "btn block" : "btn ghost block"} type="button" onClick={startCheckout} disabled={pending}>
        {pending ? "Starting checkout…" : label}
      </button>
      {error && (
        <p className="field-error" role="alert" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
    </>
  );
}
