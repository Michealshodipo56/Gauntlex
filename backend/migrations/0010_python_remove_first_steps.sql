-- Drop the onboarding-only "First Steps" entry; it is not a graded task.
DELETE FROM user_course_progress
WHERE course_id = 'python' AND unit_slug = 'python-first-steps-91a4eac53';

-- Avoid (course_id, order_index) unique collisions while renumbering.
UPDATE course_units
SET order_index = order_index + 10000
WHERE course_id = 'python';

DELETE FROM course_units
WHERE course_id = 'python' AND slug = 'python-first-steps-91a4eac53';

UPDATE course_units
SET order_index = order_index - 10001
WHERE course_id = 'python' AND order_index > 10000;
