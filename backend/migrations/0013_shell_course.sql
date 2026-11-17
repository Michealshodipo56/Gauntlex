-- Shell is the second authored course that runs on the shared learning loop
-- (server-owned checks, formal submission, audit, progression). Existing
-- users' Core, TypeScript and Python progress is untouched: this migration only
-- widens identity constraints and adds the evaluation gate. The 76 catalog rows
-- themselves are reconciled at startup from the embedded generated catalog.
ALTER TABLE user_learning_paths DROP CONSTRAINT IF EXISTS user_learning_paths_active_path_check;
ALTER TABLE user_learning_paths ADD CONSTRAINT user_learning_paths_active_path_check CHECK (active_path IN ('', 'full-stack', 'typescript', 'python', 'shell'));

ALTER TABLE user_enrolled_paths DROP CONSTRAINT IF EXISTS user_enrolled_paths_path_id_check;
ALTER TABLE user_enrolled_paths ADD CONSTRAINT user_enrolled_paths_path_id_check CHECK (path_id IN ('full-stack','typescript','python','shell'));

-- A gated unit stays visible in its course but is never unlocked, submitted or
-- completed: its trusted evaluation is not available on the current execution
-- infrastructure. The unlock chain skips gated units.
ALTER TABLE course_units ADD COLUMN IF NOT EXISTS gated boolean NOT NULL DEFAULT false;
ALTER TABLE course_units ADD COLUMN IF NOT EXISTS gate_reason text NOT NULL DEFAULT '';

ALTER TABLE submissions DROP CONSTRAINT IF EXISTS submissions_task_identity;
ALTER TABLE submissions ADD CONSTRAINT submissions_task_identity CHECK (
  (subject_id IS NOT NULL AND course_id IS NULL AND unit_slug IS NULL) OR
  (subject_id IS NULL AND course_id IS NOT NULL AND course_id IN ('python','shell') AND unit_slug IS NOT NULL)
);
