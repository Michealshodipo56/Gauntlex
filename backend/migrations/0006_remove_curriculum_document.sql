-- The repository-level subjects README documents formatting conventions. It
-- was accidentally imported with an empty/dot slug by earlier curriculum scans.
-- It is not a learner task; removing it also clears invalid progress rows via
-- the existing foreign-key cascades. Startup curriculum synchronization then
-- unlocks the first trusted Go task for affected learners.
DELETE FROM subjects
WHERE slug IN ('', '.')
   OR readme_path IN ('01/subjects/README.md', '01/subjects//README.md', '01/subjects/./README.md');
