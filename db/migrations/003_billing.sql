-- Stripe billing: subscription sync fields, webhook idempotency, and API cost tracking.

ALTER TABLE subscription DROP CONSTRAINT IF EXISTS subscription_status_check;
ALTER TABLE subscription
  ADD CONSTRAINT subscription_status_check CHECK (status IN (
    'active', 'trialing', 'past_due', 'canceled', 'incomplete',
    'incomplete_expired', 'unpaid', 'paused'
  )),
  ADD COLUMN IF NOT EXISTS stripe_price_id      TEXT,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_synced_at     TIMESTAMPTZ;

-- Every webhook event is recorded once; replays of a processed event are skipped.
CREATE TABLE IF NOT EXISTS stripe_event (
  id           TEXT PRIMARY KEY,
  type         TEXT NOT NULL,
  customer_id  TEXT,
  created_at   TIMESTAMPTZ NOT NULL,
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  attempts     INTEGER NOT NULL DEFAULT 0,
  error        TEXT
);

-- Estimated Anthropic cost of each completed analysis, from token usage.
ALTER TABLE selection_project ADD COLUMN IF NOT EXISTS cost_usd NUMERIC(10, 4);
