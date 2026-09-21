CREATE TABLE IF NOT EXISTS user_platform_state (
    user_id    text PRIMARY KEY,
    state      jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
);
