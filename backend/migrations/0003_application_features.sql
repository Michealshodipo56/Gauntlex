-- Production application state. Clerk remains the identity provider; every
-- private row is scoped by its immutable Clerk user id.

CREATE TABLE IF NOT EXISTS profiles (
    user_id text PRIMARY KEY,
    username text UNIQUE,
    display_name text NOT NULL DEFAULT '',
    email text NOT NULL DEFAULT '',
    avatar_url text NOT NULL DEFAULT '',
    bio text NOT NULL DEFAULT '',
    public_profile boolean NOT NULL DEFAULT true,
    show_progress boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id text PRIMARY KEY REFERENCES profiles(user_id) ON DELETE CASCADE,
    theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
    learning_notifications boolean NOT NULL DEFAULT true,
    assignment_notifications boolean NOT NULL DEFAULT true,
    mention_notifications boolean NOT NULL DEFAULT true,
    product_notifications boolean NOT NULL DEFAULT false,
    learning_preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    task_slug text,
    title text NOT NULL,
    content text NOT NULL DEFAULT '',
    folder text NOT NULL DEFAULT 'General',
    starred boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON notes(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    category text NOT NULL CHECK (category IN ('progress', 'assignment', 'mention', 'system')),
    title text NOT NULL,
    message text NOT NULL,
    href text,
    event_key text,
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id, event_key)
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, read_at) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    language text NOT NULL,
    source_files jsonb NOT NULL,
    status text NOT NULL CHECK (status IN ('running', 'test_failed', 'awaiting_audit', 'audit_failed', 'passed')),
    stdout text NOT NULL DEFAULT '',
    stderr text NOT NULL DEFAULT '',
    exit_code integer,
    duration_ms integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_submissions_user_subject ON submissions(user_id, subject_id, created_at DESC);

CREATE TABLE IF NOT EXISTS execution_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    language text NOT NULL,
    source_files jsonb NOT NULL,
    stdout text NOT NULL DEFAULT '',
    stderr text NOT NULL DEFAULT '',
    exit_code integer NOT NULL,
    timed_out boolean NOT NULL DEFAULT false,
    duration_ms integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_execution_runs_user_created ON execution_runs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id uuid NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    questions jsonb NOT NULL,
    answers jsonb NOT NULL DEFAULT '[]'::jsonb,
    feedback text NOT NULL DEFAULT '',
    passed boolean,
    created_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS xp_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    source text NOT NULL,
    source_id text NOT NULL,
    amount integer NOT NULL CHECK (amount > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id, source, source_id)
);
CREATE INDEX IF NOT EXISTS idx_xp_events_user ON xp_events(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS special_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    description text NOT NULL,
    difficulty text NOT NULL,
    reward_xp integer NOT NULL CHECK (reward_xp > 0),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz,
    published boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS playground_shares (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    language text NOT NULL,
    code text NOT NULL,
    expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- The Go API is the only application database principal. PostgreSQL RLS adds
-- a second boundary for deployments that set app.user_id per transaction.
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE execution_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notes_owner ON notes;
DROP POLICY IF EXISTS notifications_owner ON notifications;
DROP POLICY IF EXISTS submissions_owner ON submissions;
DROP POLICY IF EXISTS execution_runs_owner ON execution_runs;
DROP POLICY IF EXISTS audit_sessions_owner ON audit_sessions;
DROP POLICY IF EXISTS preferences_owner ON user_preferences;
CREATE POLICY notes_owner ON notes USING (user_id = current_setting('app.user_id', true)) WITH CHECK (user_id = current_setting('app.user_id', true));
CREATE POLICY notifications_owner ON notifications USING (user_id = current_setting('app.user_id', true)) WITH CHECK (user_id = current_setting('app.user_id', true));
CREATE POLICY submissions_owner ON submissions USING (user_id = current_setting('app.user_id', true)) WITH CHECK (user_id = current_setting('app.user_id', true));
CREATE POLICY execution_runs_owner ON execution_runs USING (user_id = current_setting('app.user_id', true)) WITH CHECK (user_id = current_setting('app.user_id', true));
CREATE POLICY audit_sessions_owner ON audit_sessions USING (user_id = current_setting('app.user_id', true)) WITH CHECK (user_id = current_setting('app.user_id', true));
CREATE POLICY preferences_owner ON user_preferences USING (user_id = current_setting('app.user_id', true)) WITH CHECK (user_id = current_setting('app.user_id', true));
