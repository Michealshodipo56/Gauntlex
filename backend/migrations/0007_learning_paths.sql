CREATE TABLE IF NOT EXISTS user_learning_paths (
    user_id text PRIMARY KEY REFERENCES profiles(user_id) ON DELETE CASCADE,
    active_path text NOT NULL DEFAULT '' CHECK (active_path IN ('', 'full-stack')),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Existing learners retain their current Full Stack journey.
INSERT INTO user_learning_paths(user_id, active_path)
SELECT user_id, 'full-stack' FROM profiles
ON CONFLICT(user_id) DO NOTHING;
