-- Server-owned learning loop. Browser state is never authoritative for
-- submissions, tests, audits, progression, XP, or achievements.

ALTER TABLE submissions DROP CONSTRAINT IF EXISTS submissions_status_check;
UPDATE submissions SET status = 'testing' WHERE status = 'running';
ALTER TABLE submissions
    ADD COLUMN IF NOT EXISTS attempt_number integer NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS learner_feedback text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS internal_result jsonb NOT NULL DEFAULT '{}'::jsonb;
WITH ranked AS (
    SELECT id,row_number() OVER(PARTITION BY user_id,subject_id ORDER BY created_at,id)::integer attempt_number
    FROM submissions
)
UPDATE submissions s SET attempt_number=ranked.attempt_number FROM ranked WHERE ranked.id=s.id;
ALTER TABLE submissions ADD CONSTRAINT submissions_status_check
    CHECK (status IN ('in_progress','submitted','testing','test_failed','awaiting_audit','audit_in_progress','audit_failed','passed'));
CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_attempt_number
    ON submissions(user_id, subject_id, attempt_number);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(user_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS test_results (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id uuid NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,
    passed boolean NOT NULL,
    exit_code integer NOT NULL,
    timed_out boolean NOT NULL DEFAULT false,
    duration_ms integer NOT NULL DEFAULT 0,
    learner_feedback text NOT NULL DEFAULT '',
    internal_result jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_test_results_passed ON test_results(passed, created_at DESC);

ALTER TABLE audit_sessions
    ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
    ADD COLUMN IF NOT EXISTS evaluations jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS overall_result text,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
UPDATE audit_sessions SET status=CASE WHEN passed=true THEN 'passed' WHEN passed=false THEN 'failed' ELSE 'pending' END;
ALTER TABLE audit_sessions DROP CONSTRAINT IF EXISTS audit_sessions_status_check;
ALTER TABLE audit_sessions ADD CONSTRAINT audit_sessions_status_check
    CHECK (status IN ('pending','in_progress','failed','passed'));
CREATE INDEX IF NOT EXISTS idx_audit_sessions_owner_status ON audit_sessions(user_id,status,created_at DESC);

ALTER TABLE user_progress DROP CONSTRAINT IF EXISTS user_progress_status_check;
UPDATE user_progress SET status='passed' WHERE status='completed';
UPDATE user_progress SET status='current' WHERE status='unlocked';
UPDATE user_progress SET status='audit_in_progress' WHERE status='auditing';
ALTER TABLE user_progress
    ADD COLUMN IF NOT EXISTS unlocked_at timestamptz,
    ADD COLUMN IF NOT EXISTS passed_at timestamptz,
    ADD COLUMN IF NOT EXISTS failed_audits integer NOT NULL DEFAULT 0;
UPDATE user_progress SET unlocked_at=COALESCE(unlocked_at,updated_at) WHERE status IN ('current','submitted','audit_in_progress','passed');
UPDATE user_progress SET passed_at=COALESCE(passed_at,updated_at) WHERE status='passed';
ALTER TABLE user_progress ADD CONSTRAINT user_progress_status_check
    CHECK (status IN ('locked','current','submitted','testing','awaiting_audit','audit_in_progress','test_failed','audit_failed','passed'));
CREATE INDEX IF NOT EXISTS idx_user_progress_passed_at ON user_progress(user_id,passed_at DESC) WHERE passed_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS achievements (
    id text PRIMARY KEY,
    title text NOT NULL,
    description text NOT NULL,
    threshold integer NOT NULL DEFAULT 1 CHECK (threshold > 0)
);
INSERT INTO achievements(id,title,description,threshold) VALUES
    ('first-task','First Steps','Complete your first task.',1),
    ('five-tasks','Project Builder','Complete five tasks.',5),
    ('first-audit','Audit Ready','Pass your first AI audit.',1)
ON CONFLICT(id) DO NOTHING;

CREATE TABLE IF NOT EXISTS user_achievements (
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    achievement_id text NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
    source_id text NOT NULL,
    awarded_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(user_id,achievement_id)
);
CREATE INDEX IF NOT EXISTS idx_user_achievements_awarded ON user_achievements(user_id,awarded_at DESC);

CREATE TABLE IF NOT EXISTS learning_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    event_type text NOT NULL,
    subject_id uuid REFERENCES subjects(id) ON DELETE SET NULL,
    submission_id uuid REFERENCES submissions(id) ON DELETE SET NULL,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    event_key text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id,event_key)
);
CREATE INDEX IF NOT EXISTS idx_learning_events_user_created ON learning_events(user_id,created_at DESC);

-- Shell warm-ups are special tasks in Gauntlex. New learners begin with the
-- first Go task instead of the legacy shell sequence.
UPDATE subjects SET optional=true WHERE slug IN
    ('cl','cl-camp1','cl-camp2','cl-camp3','cl-camp4','cl-camp5','cl-camp6','cl-camp7','cl-camp8','explain','to-git-or-not-to-git','who-are-you','now-get-to-work','0-shell','0-shell--job-control','0-shell--scripting');
UPDATE user_progress up SET status='locked',updated_at=now()
FROM subjects s WHERE s.id=up.subject_id AND s.optional=true AND up.status<>'passed';
INSERT INTO user_progress(user_id,subject_id,status,attempts,unlocked_at)
SELECT users.user_id,hello.id,'current',0,now()
FROM (SELECT DISTINCT user_id FROM user_progress) users
CROSS JOIN subjects hello
WHERE hello.slug='hello'
  AND NOT EXISTS(SELECT 1 FROM user_progress up JOIN subjects s ON s.id=up.subject_id WHERE up.user_id=users.user_id AND s.optional=false AND up.status<>'locked')
ON CONFLICT(user_id,subject_id) DO UPDATE SET status='current',unlocked_at=COALESCE(user_progress.unlocked_at,now()),updated_at=now();
