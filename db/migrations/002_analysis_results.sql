-- AI analysis runs: structured inputs, the validated result, and failure details.

ALTER TABLE selection_project
  ALTER COLUMN process DROP NOT NULL,
  ALTER COLUMN quantity DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS inputs       JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS error        TEXT,
  ADD COLUMN IF NOT EXISTS model        TEXT,
  ADD COLUMN IF NOT EXISTS usage        JSONB,
  ADD COLUMN IF NOT EXISTS started_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Drafts saved before analysis existed keep their brief; move their old fields into inputs.
UPDATE selection_project
SET inputs = jsonb_build_object(
  'details', jsonb_strip_nulls(jsonb_build_object('process', process)),
  'desiredProperties', '[]'::jsonb
)
WHERE inputs = '{}'::jsonb;

CREATE INDEX IF NOT EXISTS selection_project_user_started_idx
  ON selection_project (user_id, started_at DESC);
