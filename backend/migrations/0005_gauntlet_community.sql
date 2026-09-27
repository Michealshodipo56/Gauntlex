-- Sequential gauntlet: shell/CLI warm-ups stay optional and never gate the core path.
UPDATE subjects SET optional = true
WHERE slug IN (
    'cl','cl-camp1','cl-camp2','cl-camp3','cl-camp4','cl-camp5','cl-camp6','cl-camp7','cl-camp8',
    'explain','who-are-you','to-git-or-not-to-git','now-get-to-work','0-shell'
) OR slug LIKE '0-shell--%' OR slug LIKE 'cl-camp%';

CREATE TABLE IF NOT EXISTS user_activity (
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    activity_date date NOT NULL,
    PRIMARY KEY (user_id, activity_date)
);
CREATE INDEX IF NOT EXISTS idx_user_activity_date ON user_activity(activity_date DESC);

CREATE TABLE IF NOT EXISTS audit_feedback (
    submission_id uuid PRIMARY KEY REFERENCES submissions(id) ON DELETE CASCADE,
    feedback text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
);
