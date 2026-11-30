-- Matric application tables. Better Auth creates and owns "user", "session",
-- "account" and "verification" (see scripts/migrate.ts); these reference them.

CREATE TABLE IF NOT EXISTS subscription (
  user_id                TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  plan                   TEXT NOT NULL DEFAULT 'student'
                           CHECK (plan IN ('student', 'designer', 'team')),
  status                 TEXT NOT NULL DEFAULT 'active'
                           CHECK (status IN ('active', 'trialing', 'past_due', 'canceled', 'incomplete')),
  stripe_customer_id     TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  current_period_end     TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS selection_project (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  brief       TEXT NOT NULL,
  priorities  TEXT[] NOT NULL DEFAULT '{}',
  process     TEXT NOT NULL,
  quantity    TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft', 'running', 'complete', 'failed')),
  result      JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS selection_project_user_created_idx
  ON selection_project (user_id, created_at DESC);
