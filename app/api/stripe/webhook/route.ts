import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { processWebhookEvent } from "@/lib/billing";
import { getStripe } from "@/lib/stripe";

/** Stripe webhooks. Every request must carry a valid Stripe signature. */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set; rejecting webhook.");
    return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  let stripe: Stripe;
  try {
    stripe = getStripe();
  } catch (error) {
    console.error("Stripe isn't configured; rejecting webhook:", (error as Error).message);
    return NextResponse.json({ error: "Stripe not configured." }, { status: 503 });
  }

  // The signature covers the exact raw body, so read it before any parsing.
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  try {
    const result = await processWebhookEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (error) {
    console.error(`Webhook ${event.id} (${event.type}) failed:`, error);
    // A non-2xx response makes Stripe retry the event later.
    return NextResponse.json({ error: "Processing failed." }, { status: 500 });
  }
}
