package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

func (s *Store) PythonSubject(ctx context.Context, slug string) (*Subject, error) {
	subject := &Subject{ID: slug, Slug: slug, HasAutomatedTests: true}
	err := s.pool.QueryRow(ctx, `SELECT title,order_index FROM course_units WHERE course_id='python' AND slug=$1`, slug).Scan(&subject.Title, &subject.OrderIndex)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrSubjectNotFound
	}
	return subject, err
}

func (s *Store) CanAccessPython(ctx context.Context, userID, slug string) (bool, error) {
	if err := s.EnsureActiveCourse(ctx, userID, "python"); err != nil {
		return false, nil
	}
	progress, err := s.CourseProgressForUser(ctx, userID, "python")
	if err != nil {
		return false, err
	}
	for _, value := range append(progress.Unlocked, progress.Completed...) {
		if value == slug {
			return true, nil
		}
	}
	return false, nil
}

func (s *Store) CreatePythonSubmission(ctx context.Context, userID string, subject Subject, files json.RawMessage) (*Submission, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var active, status string
	if err = tx.QueryRow(ctx, `SELECT active_path FROM user_learning_paths WHERE user_id=$1 FOR UPDATE`, userID).Scan(&active); err != nil {
		return nil, err
	}
	if active != "python" {
		return nil, ErrSubjectLocked
	}
	if err = tx.QueryRow(ctx, `SELECT status FROM user_course_progress WHERE user_id=$1 AND course_id='python' AND unit_slug=$2 FOR UPDATE`, userID, subject.Slug).Scan(&status); err != nil || status != "current" {
		return nil, ErrSubjectLocked
	}
	var pending bool
	if err = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM submissions WHERE user_id=$1 AND course_id='python' AND unit_slug=$2 AND status IN ('submitted','testing','awaiting_audit','audit_in_progress'))`, userID, subject.Slug).Scan(&pending); err != nil {
		return nil, err
	}
	if pending {
		return nil, ErrSubjectLocked
	}
	submission := &Submission{UserID: userID, SubjectSlug: subject.Slug, CourseID: "python", Language: "python", SourceFiles: files}
	err = tx.QueryRow(ctx, `INSERT INTO submissions(user_id,course_id,unit_slug,attempt_number,language,source_files,status) SELECT $1,'python',$2,COALESCE(max(attempt_number),0)+1,'python',$3,'submitted' FROM submissions WHERE user_id=$1 AND course_id='python' AND unit_slug=$2 RETURNING id,attempt_number,status,created_at,updated_at`, userID, subject.Slug, files).Scan(&submission.ID, &submission.AttemptNumber, &submission.Status, &submission.CreatedAt, &submission.UpdatedAt)
	if err != nil {
		return nil, err
	}
	if _, err = tx.Exec(ctx, `UPDATE user_course_progress SET attempts=attempts+1,updated_at=now() WHERE user_id=$1 AND course_id='python' AND unit_slug=$2`, userID, subject.Slug); err != nil {
		return nil, err
	}
	if err = tx.Commit(ctx); err != nil {
		return nil, err
	}
	return submission, nil
}

func completePythonAuditTx(ctx context.Context, tx pgx.Tx, userID, submissionID string, passed bool, feedback string) error {
	var slug string
	status := "audit_failed"
	if passed {
		status = "passed"
	}
	if err := tx.QueryRow(ctx, `UPDATE submissions SET status=$3,learner_feedback=$4,updated_at=now() WHERE id=$1 AND user_id=$2 AND course_id='python' AND status='audit_in_progress' RETURNING unit_slug`, submissionID, userID, status, feedback).Scan(&slug); err != nil {
		return err
	}
	if !passed {
		return nil
	}
	if _, err := tx.Exec(ctx, `UPDATE user_course_progress SET status='completed',checks_passed=true,completed_at=COALESCE(completed_at,now()),updated_at=now() WHERE user_id=$1 AND course_id='python' AND unit_slug=$2`, userID, slug); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO xp_events(user_id,source,source_id,amount) VALUES($1,'course-unit','python:'||$2,150) ON CONFLICT(user_id,source,source_id) DO NOTHING`, userID, slug); err != nil {
		return err
	}
	var nextSlug, title string
	err := tx.QueryRow(ctx, `SELECT slug,title FROM course_units WHERE course_id='python' AND order_index>(SELECT order_index FROM course_units WHERE course_id='python' AND slug=$1) ORDER BY order_index LIMIT 1`, slug).Scan(&nextSlug, &title)
	if err == nil {
		if _, err = tx.Exec(ctx, `INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,unlocked_at) VALUES($1,'python',$2,'current',now()) ON CONFLICT(user_id,course_id,unit_slug) DO NOTHING`, userID, nextSlug); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) VALUES($1,'progress','Next task unlocked',$2,$3,$4) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, title+" is ready.", "/courses/python/tasks/"+nextSlug, "python-unlocked-"+nextSlug); err != nil {
			return err
		}
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	for _, achievement := range []struct {
		id    string
		count int
	}{{"first-task", 1}, {"five-tasks", 5}, {"first-audit", 1}} {
		if _, err := tx.Exec(ctx, `INSERT INTO user_achievements(user_id,achievement_id,source_id) SELECT $1,$2,$3 WHERE (SELECT count(*) FROM submissions WHERE user_id=$1 AND status='passed') >= $4 ON CONFLICT DO NOTHING`, userID, achievement.id, submissionID, achievement.count); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) addPythonAuditProgress(ctx context.Context, userID string, snapshot *ProgressSnapshot) error {
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT ON (su.unit_slug) su.unit_slug,su.id,su.status,COALESCE(a.id::text,'') FROM submissions su LEFT JOIN audit_sessions a ON a.submission_id=su.id WHERE su.user_id=$1 AND su.course_id='python' ORDER BY su.unit_slug,su.attempt_number DESC`, userID)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var slug string
		var summary SubmissionSummary
		if err = rows.Scan(&slug, &summary.ID, &summary.Status, &summary.AuditID); err != nil {
			return err
		}
		snapshot.Submissions[slug] = summary
		if summary.Status == SubmissionPassed {
			snapshot.AuditPassed = append(snapshot.AuditPassed, slug)
		}
		if summary.Status == SubmissionAwaitingAudit || summary.Status == SubmissionAuditInProgress {
			snapshot.Submitted = append(snapshot.Submitted, slug)
			snapshot.PendingAudits[slug] = summary.AuditID
		}
	}
	if err = rows.Err(); err != nil {
		return fmt.Errorf("load Python audits: %w", err)
	}
	if len(snapshot.AuditPassed) > 0 {
		snapshot.Achievements = append(snapshot.Achievements, "first-task", "first-audit")
	}
	if len(snapshot.AuditPassed) >= 5 {
		snapshot.Achievements = append(snapshot.Achievements, "five-tasks")
	}
	return nil
}
