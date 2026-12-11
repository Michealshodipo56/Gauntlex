package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
)

// AuthoredCourse describes a focused course whose tasks are evaluated by
// server-owned checks and then audited before they count as complete. Python
// and Shell share this learning loop; Core and TypeScript use their own.
type AuthoredCourse struct {
	ID         string
	Name       string
	SlugPrefix string
	// Language is the execution label recorded for informal runs and checks.
	Language string
	// AuditXP is awarded once, when the unit's audit is passed.
	AuditXP int
}

var authoredCourses = []AuthoredCourse{
	{ID: "python", Name: "Python", SlugPrefix: "python-", Language: "python", AuditXP: 150},
	{ID: "shell", Name: "Shell", SlugPrefix: "shell-", Language: "shell-course", AuditXP: 150},
}

// ErrCourseUnitGated is returned for a unit whose trusted evaluation is not
// available. It is never unlocked, submitted or completed.
var ErrCourseUnitGated = errors.New("evaluation is not available for this task")

func AuthoredCourseForSlug(slug string) (AuthoredCourse, bool) {
	for _, course := range authoredCourses {
		if strings.HasPrefix(slug, course.SlugPrefix) {
			return course, true
		}
	}
	return AuthoredCourse{}, false
}

func AuthoredCourseByID(id string) (AuthoredCourse, bool) {
	for _, course := range authoredCourses {
		if course.ID == id {
			return course, true
		}
	}
	return AuthoredCourse{}, false
}

func IsAuthoredCourse(id string) bool {
	_, ok := AuthoredCourseByID(id)
	return ok
}

// CourseExecutionLanguage is the label under which a course's informal runs
// are recorded, so coding time stays attributed to the right course.
func CourseExecutionLanguage(courseID string) string {
	if course, ok := AuthoredCourseByID(courseID); ok {
		return course.Language
	}
	return courseID
}

func (s *Store) AuthoredSubject(ctx context.Context, slug string) (*Subject, error) {
	course, ok := AuthoredCourseForSlug(slug)
	if !ok {
		return nil, ErrSubjectNotFound
	}
	subject := &Subject{ID: slug, Slug: slug, HasAutomatedTests: true}
	err := s.pool.QueryRow(ctx, `SELECT title,order_index,gated,gate_reason FROM course_units WHERE course_id=$1 AND slug=$2`, course.ID, slug).Scan(&subject.Title, &subject.OrderIndex, &subject.Gated, &subject.GateReason)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrSubjectNotFound
	}
	if subject.Gated {
		subject.HasAutomatedTests = false
	}
	return subject, err
}

// CanAccessAuthored reports whether the learner's active course is the unit's
// course and the unit is unlocked or already completed. The browser's view of
// locks is only a presentation of this server decision.
func (s *Store) CanAccessAuthored(ctx context.Context, userID, slug string) (bool, error) {
	course, ok := AuthoredCourseForSlug(slug)
	if !ok {
		return false, nil
	}
	if err := s.EnsureActiveCourse(ctx, userID, course.ID); err != nil {
		return false, nil
	}
	progress, err := s.CourseProgressForUser(ctx, userID, course.ID)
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

func (s *Store) CreateAuthoredSubmission(ctx context.Context, userID string, subject Subject, files json.RawMessage) (*Submission, error) {
	course, ok := AuthoredCourseForSlug(subject.Slug)
	if !ok {
		return nil, ErrSubjectNotFound
	}
	if subject.Gated {
		return nil, ErrCourseUnitGated
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var active, status string
	if err = tx.QueryRow(ctx, `SELECT active_path FROM user_learning_paths WHERE user_id=$1 FOR UPDATE`, userID).Scan(&active); err != nil {
		return nil, err
	}
	if active != course.ID {
		return nil, ErrSubjectLocked
	}
	if err = tx.QueryRow(ctx, `SELECT status FROM user_course_progress WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3 FOR UPDATE`, userID, course.ID, subject.Slug).Scan(&status); err != nil || status != "current" {
		return nil, ErrSubjectLocked
	}
	var pending bool
	if err = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM submissions WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3 AND status IN ('submitted','testing','awaiting_audit','audit_in_progress'))`, userID, course.ID, subject.Slug).Scan(&pending); err != nil {
		return nil, err
	}
	if pending {
		return nil, ErrSubjectLocked
	}
	submission := &Submission{UserID: userID, SubjectSlug: subject.Slug, CourseID: course.ID, Language: course.Language, SourceFiles: files}
	err = tx.QueryRow(ctx, `INSERT INTO submissions(user_id,course_id,unit_slug,attempt_number,language,source_files,status) SELECT $1,$2,$3,COALESCE(max(attempt_number),0)+1,$4,$5,'submitted' FROM submissions WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3 RETURNING id,attempt_number,status,created_at,updated_at`, userID, course.ID, subject.Slug, course.Language, files).Scan(&submission.ID, &submission.AttemptNumber, &submission.Status, &submission.CreatedAt, &submission.UpdatedAt)
	if err != nil {
		return nil, err
	}
	if _, err = tx.Exec(ctx, `UPDATE user_course_progress SET attempts=attempts+1,updated_at=now() WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3`, userID, course.ID, subject.Slug); err != nil {
		return nil, err
	}
	if err = tx.Commit(ctx); err != nil {
		return nil, err
	}
	return submission, nil
}

// completeAuthoredAuditTx finishes an audited unit in the same transaction as
// the audit verdict: it completes the unit, awards XP once, unlocks the next
// non-gated unit and records the notification and achievements.
func completeAuthoredAuditTx(ctx context.Context, tx pgx.Tx, userID, submissionID string, passed bool, feedback string) error {
	var slug, courseID string
	status := "audit_failed"
	if passed {
		status = "passed"
	}
	if err := tx.QueryRow(ctx, `UPDATE submissions SET status=$3,learner_feedback=$4,updated_at=now() WHERE id=$1 AND user_id=$2 AND course_id IS NOT NULL AND status='audit_in_progress' RETURNING unit_slug,course_id`, submissionID, userID, status, feedback).Scan(&slug, &courseID); err != nil {
		return err
	}
	if !passed {
		return nil
	}
	course, ok := AuthoredCourseByID(courseID)
	if !ok {
		return fmt.Errorf("submission belongs to unknown course %q", courseID)
	}
	if _, err := tx.Exec(ctx, `UPDATE user_course_progress SET status='completed',checks_passed=true,completed_at=COALESCE(completed_at,now()),updated_at=now() WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3`, userID, course.ID, slug); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO xp_events(user_id,source,source_id,amount) VALUES($1,'course-unit',$2,$3) ON CONFLICT(user_id,source,source_id) DO NOTHING`, userID, course.ID+":"+slug, course.AuditXP); err != nil {
		return err
	}
	var nextSlug, title string
	err := tx.QueryRow(ctx, `SELECT slug,title FROM course_units WHERE course_id=$1 AND NOT gated AND order_index>(SELECT order_index FROM course_units WHERE course_id=$1 AND slug=$2) ORDER BY order_index LIMIT 1`, course.ID, slug).Scan(&nextSlug, &title)
	if err == nil {
		if _, err = tx.Exec(ctx, `INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,unlocked_at) VALUES($1,$2,$3,'current',now()) ON CONFLICT(user_id,course_id,unit_slug) DO NOTHING`, userID, course.ID, nextSlug); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) VALUES($1,'progress','Next task unlocked',$2,$3,$4) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, title+" is ready.", "/courses/"+course.ID+"/tasks/"+nextSlug, course.ID+"-unlocked-"+nextSlug); err != nil {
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

func (s *Store) addAuthoredAuditProgress(ctx context.Context, userID, courseID string, snapshot *ProgressSnapshot) error {
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT ON (su.unit_slug) su.unit_slug,su.id,su.status,COALESCE(a.id::text,'') FROM submissions su LEFT JOIN audit_sessions a ON a.submission_id=su.id WHERE su.user_id=$1 AND su.course_id=$2 ORDER BY su.unit_slug,su.attempt_number DESC`, userID, courseID)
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
		if (summary.Status == SubmissionAwaitingAudit || summary.Status == SubmissionAuditInProgress) && summary.AuditID != "" {
			snapshot.Submitted = append(snapshot.Submitted, slug)
			snapshot.PendingAudits[slug] = summary.AuditID
		}
	}
	if err = rows.Err(); err != nil {
		return fmt.Errorf("load %s audits: %w", courseID, err)
	}
	if len(snapshot.AuditPassed) > 0 {
		snapshot.Achievements = append(snapshot.Achievements, "first-task", "first-audit")
	}
	if len(snapshot.AuditPassed) >= 5 {
		snapshot.Achievements = append(snapshot.Achievements, "five-tasks")
	}
	return nil
}
