-- Python uses the same submission and audit records as Core, with a separate
-- course identity and progress table. Existing completions remain reviewable.
ALTER TABLE submissions ALTER COLUMN subject_id DROP NOT NULL;
ALTER TABLE submissions ADD COLUMN course_id text;
ALTER TABLE submissions ADD COLUMN unit_slug text;
ALTER TABLE submissions ADD CONSTRAINT submissions_course_unit_fk
  FOREIGN KEY(course_id,unit_slug) REFERENCES course_units(course_id,slug);
ALTER TABLE submissions ADD CONSTRAINT submissions_task_identity CHECK (
  (subject_id IS NOT NULL AND course_id IS NULL AND unit_slug IS NULL) OR
  (subject_id IS NULL AND course_id IS NOT NULL AND course_id='python' AND unit_slug IS NOT NULL)
);
CREATE UNIQUE INDEX idx_course_submission_attempt ON submissions(user_id,course_id,unit_slug,attempt_number) WHERE course_id IS NOT NULL;
