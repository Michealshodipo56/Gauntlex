package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

var ErrNoCurrentSubject = errors.New("user has no unlocked subject (progress not initialized)")

type ProgressSnapshot struct {
	Completed      []string                     `json:"completed"`
	Submitted      []string                     `json:"submitted"`
	AuditPassed    []string                     `json:"auditPassed"`
	Unlocked       []string                     `json:"unlocked"`
	Locked         []string                     `json:"locked"`
	Current        string                       `json:"current"`
	Attempts       map[string]int               `json:"attempts"`
	CompletedAt    map[string]string            `json:"completedAt"`
	CodingSeconds  int                          `json:"codingSeconds"`
	XP             int                          `json:"xp"`
	Streak         int                          `json:"streak"`
	Total          int                          `json:"total"`
	RecentActivity []LearningActivity           `json:"recentActivity"`
	Submissions    map[string]SubmissionSummary `json:"submissions"`
	Achievements   []string                     `json:"achievements"`
	PendingAudits  map[string]string            `json:"pendingAudits"`
	CurrentSlug    string                       `json:"currentSlug"`
	// Gated maps units whose trusted evaluation is unavailable to the reason.
	// They are excluded from Total and never unlock.
	Gated     map[string]string `json:"gated"`
	UpdatedAt time.Time         `json:"updatedAt"`
}

type LearningActivity struct {
	Type      string    `json:"type"`
	Slug      string    `json:"slug"`
	Title     string    `json:"title"`
	CreatedAt time.Time `json:"createdAt"`
}

type SubmissionSummary struct {
	ID      string           `json:"id"`
	Status  SubmissionStatus `json:"status"`
	AuditID string           `json:"auditId,omitempty"`
}

func (s *Store) ProgressForUser(ctx context.Context, userID string) (*ProgressSnapshot, error) {
	if err := s.EnsureUserInitialized(ctx, userID); err != nil {
		return nil, err
	}
	snapshot := &ProgressSnapshot{Completed: []string{}, Submitted: []string{}, AuditPassed: []string{}, Unlocked: []string{}, Locked: []string{}, Attempts: map[string]int{}, CompletedAt: map[string]string{}, RecentActivity: []LearningActivity{}, Submissions: map[string]SubmissionSummary{}, Achievements: []string{}, PendingAudits: map[string]string{}, UpdatedAt: time.Unix(0, 0)}
	rows, err := s.pool.Query(ctx, `SELECT sub.slug,COALESCE(up.status,'locked'),COALESCE(up.attempts,0),COALESCE(up.updated_at,to_timestamp(0)),up.passed_at FROM subjects sub JOIN phases p ON p.id=sub.phase_id JOIN tracks t ON t.id=p.track_id LEFT JOIN user_progress up ON up.subject_id=sub.id AND up.user_id=$1 WHERE sub.optional=false AND sub.has_automated_tests=true ORDER BY t.order_index,p.order_index,sub.order_index`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var slug string
		var status ProgressStatus
		var attempts int
		var updated time.Time
		var passedAt *time.Time
		if err := rows.Scan(&slug, &status, &attempts, &updated, &passedAt); err != nil {
			return nil, err
		}
		snapshot.Attempts[slug] = attempts
		if updated.After(snapshot.UpdatedAt) {
			snapshot.UpdatedAt = updated
		}
		switch status {
		case StatusPassed:
			snapshot.Completed = append(snapshot.Completed, slug)
			snapshot.AuditPassed = append(snapshot.AuditPassed, slug)
			if passedAt != nil {
				snapshot.CompletedAt[slug] = passedAt.Format(time.RFC3339)
			} else {
				snapshot.CompletedAt[slug] = updated.Format(time.RFC3339)
			}
		case StatusCurrent, StatusTestFailed, StatusAuditFailed:
			snapshot.Unlocked = append(snapshot.Unlocked, slug)
			if snapshot.Current == "" {
				snapshot.Current = slug
				snapshot.CurrentSlug = slug
			}
		case StatusSubmitted, StatusTesting, StatusAwaitingAudit, StatusAuditInProgress:
			snapshot.Submitted = append(snapshot.Submitted, slug)
			snapshot.Unlocked = append(snapshot.Unlocked, slug)
			if snapshot.Current == "" {
				snapshot.Current = slug
				snapshot.CurrentSlug = slug
			}
		default:
			snapshot.Locked = append(snapshot.Locked, slug)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	_ = s.pool.QueryRow(ctx, `SELECT COALESCE(sum(duration_ms),0)/1000 FROM execution_runs WHERE user_id=$1`, userID).Scan(&snapshot.CodingSeconds)
	_ = s.pool.QueryRow(ctx, `SELECT COALESCE(sum(amount),0) FROM xp_events WHERE user_id=$1 AND source<>'course-unit'`, userID).Scan(&snapshot.XP)
	_ = s.pool.QueryRow(ctx, `SELECT count(*) FROM subjects WHERE optional=false AND has_automated_tests=true`).Scan(&snapshot.Total)
	var activeDays []time.Time
	dayRows, dayErr := s.pool.Query(ctx, `SELECT DISTINCT date_trunc('day',passed_at) FROM user_progress WHERE user_id=$1 AND passed_at IS NOT NULL ORDER BY 1 DESC`, userID)
	if dayErr == nil {
		for dayRows.Next() {
			var day time.Time
			if dayRows.Scan(&day) == nil {
				activeDays = append(activeDays, day)
			}
		}
		dayRows.Close()
	}
	snapshot.Streak = consecutiveDayCount(activeDays, time.Now())
	activityRows, activityErr := s.pool.Query(ctx, `SELECT e.event_type,COALESCE(sub.slug,''),COALESCE(sub.title,''),e.created_at FROM learning_events e LEFT JOIN subjects sub ON sub.id=e.subject_id WHERE e.user_id=$1 ORDER BY e.created_at DESC LIMIT 12`, userID)
	if activityErr == nil {
		defer activityRows.Close()
		for activityRows.Next() {
			var item LearningActivity
			if activityRows.Scan(&item.Type, &item.Slug, &item.Title, &item.CreatedAt) == nil {
				snapshot.RecentActivity = append(snapshot.RecentActivity, item)
			}
		}
	}
	submissionRows, submissionErr := s.pool.Query(ctx, `SELECT DISTINCT ON (sub.slug) sub.slug,su.id,su.status,COALESCE(a.id::text,'') FROM submissions su JOIN subjects sub ON sub.id=su.subject_id LEFT JOIN audit_sessions a ON a.submission_id=su.id WHERE su.user_id=$1 ORDER BY sub.slug,su.created_at DESC`, userID)
	if submissionErr == nil {
		defer submissionRows.Close()
		for submissionRows.Next() {
			var slug string
			var item SubmissionSummary
			if submissionRows.Scan(&slug, &item.ID, &item.Status, &item.AuditID) == nil {
				snapshot.Submissions[slug] = item
				if item.AuditID != "" && (item.Status == SubmissionAwaitingAudit || item.Status == SubmissionAuditInProgress) {
					snapshot.PendingAudits[slug] = item.AuditID
				}
			}
		}
	}
	achievementRows, achievementErr := s.pool.Query(ctx, `SELECT achievement_id FROM user_achievements WHERE user_id=$1 ORDER BY awarded_at`, userID)
	if achievementErr == nil {
		defer achievementRows.Close()
		for achievementRows.Next() {
			var id string
			if achievementRows.Scan(&id) == nil {
				snapshot.Achievements = append(snapshot.Achievements, id)
			}
		}
	}
	return snapshot, nil
}

func consecutiveDayCount(days []time.Time, now time.Time) int {
	if len(days) == 0 {
		return 0
	}
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	first := time.Date(days[0].In(now.Location()).Year(), days[0].In(now.Location()).Month(), days[0].In(now.Location()).Day(), 0, 0, 0, 0, now.Location())
	if today.Sub(first) > 24*time.Hour {
		return 0
	}
	if first.Before(today) {
		today = today.AddDate(0, 0, -1)
	}
	count := 0
	for _, raw := range days {
		day := time.Date(raw.In(now.Location()).Year(), raw.In(now.Location()).Month(), raw.In(now.Location()).Day(), 0, 0, 0, 0, now.Location())
		if day.Equal(today.AddDate(0, 0, -count)) {
			count++
		}
	}
	return count
}

// CurrentSubjectForUser returns the subject the user is currently unlocked
// on, i.e. the lowest order_index subject across all tracks/phases whose
// progress row is current (not yet passed).
func (s *Store) CurrentSubjectForUser(ctx context.Context, userID string) (*Subject, error) {
	const q = `
		SELECT s.id, s.phase_id, s.slug, s.title, s.order_index,
		       s.readme_path, s.audit_path, s.has_automated_tests,
		       s.optional, s.confidence
		FROM subjects s
		JOIN user_progress up ON up.subject_id = s.id
		JOIN phases p ON p.id = s.phase_id
		JOIN tracks t ON t.id = p.track_id
		WHERE up.user_id = $1 AND s.has_automated_tests=true AND up.status IN ('current','test_failed','audit_failed','submitted','testing','awaiting_audit','audit_in_progress')
		ORDER BY t.order_index, p.order_index, s.order_index
		LIMIT 1
	`
	row := s.pool.QueryRow(ctx, q, userID)

	var subj Subject
	err := row.Scan(&subj.ID, &subj.PhaseID, &subj.Slug, &subj.Title, &subj.OrderIndex,
		&subj.ReadmePath, &subj.AuditPath, &subj.HasAutomatedTests, &subj.Optional, &subj.Confidence)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNoCurrentSubject
	}
	if err != nil {
		return nil, fmt.Errorf("query current subject: %w", err)
	}
	return &subj, nil
}

// EnsureUserInitialized seeds a brand-new user's progress with the very
// first subject unlocked, if they have no progress rows at all yet.
func (s *Store) EnsureUserInitialized(ctx context.Context, userID string) error {
	const checkQ = `SELECT EXISTS(SELECT 1 FROM user_progress WHERE user_id = $1)`
	var exists bool
	if err := s.pool.QueryRow(ctx, checkQ, userID).Scan(&exists); err != nil {
		return fmt.Errorf("check user progress: %w", err)
	}
	if exists {
		return nil
	}

	const firstSubjectQ = `
		SELECT s.id FROM subjects s
		JOIN phases p ON p.id = s.phase_id
		JOIN tracks t ON t.id = p.track_id
		WHERE s.optional=false AND s.has_automated_tests=true
		ORDER BY t.order_index, p.order_index, s.order_index
		LIMIT 1
	`
	var firstSubjectID string
	if err := s.pool.QueryRow(ctx, firstSubjectQ).Scan(&firstSubjectID); err != nil {
		return fmt.Errorf("find first subject: %w", err)
	}

	const insertQ = `
		INSERT INTO user_progress (user_id, subject_id, status, attempts)
		VALUES ($1, $2, 'current', 0)
		ON CONFLICT (user_id,subject_id) DO NOTHING
	`
	if _, err := s.pool.Exec(ctx, insertQ, userID, firstSubjectID); err != nil {
		return fmt.Errorf("insert initial progress: %w", err)
	}
	return nil
}

// ResetUserProgress clears curriculum progress for an existing account and
// re-unlocks the first graded subject. Profile, notes, preferences, and
// playground shares are kept.
func (s *Store) ResetUserProgress(ctx context.Context, userID string) error {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return err
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	for _, query := range []string{
		`DELETE FROM submissions WHERE user_id=$1`,
		`DELETE FROM attempts WHERE user_id=$1`,
		`DELETE FROM guide_messages WHERE user_id=$1`,
		`DELETE FROM execution_runs WHERE user_id=$1`,
		`DELETE FROM user_achievements WHERE user_id=$1`,
		`DELETE FROM learning_events WHERE user_id=$1`,
		`DELETE FROM xp_events WHERE user_id=$1`,
		`DELETE FROM user_activity WHERE user_id=$1`,
		`DELETE FROM user_platform_state WHERE user_id=$1`,
		`DELETE FROM user_progress WHERE user_id=$1`,
		`DELETE FROM user_course_progress WHERE user_id=$1`,
		`DELETE FROM notifications WHERE user_id=$1 AND category='progress'`,
	} {
		if _, err = tx.Exec(ctx, query, userID); err != nil {
			return fmt.Errorf("reset progress: %w", err)
		}
	}

	const firstSubjectQ = `
		SELECT s.id FROM subjects s
		JOIN phases p ON p.id = s.phase_id
		JOIN tracks t ON t.id = p.track_id
		WHERE s.optional=false AND s.has_automated_tests=true
		ORDER BY t.order_index, p.order_index, s.order_index
		LIMIT 1
	`
	var firstSubjectID string
	if err = tx.QueryRow(ctx, firstSubjectQ).Scan(&firstSubjectID); err != nil {
		return fmt.Errorf("find first subject: %w", err)
	}
	if _, err = tx.Exec(ctx, `
		INSERT INTO user_progress (user_id, subject_id, status, attempts, unlocked_at)
		VALUES ($1, $2, 'current', 0, now())
		ON CONFLICT (user_id,subject_id) DO UPDATE SET status='current', attempts=0, failed_audits=0, passed_at=NULL, unlocked_at=now(), updated_at=now()
	`, userID, firstSubjectID); err != nil {
		return fmt.Errorf("unlock first subject: %w", err)
	}
	// Keep enrollments and reset every enrolled focused course to its first
	// available unit, just as Core was reset above. Do not delete notes or preferences.
	if _, err = tx.Exec(ctx, `
		INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,attempts,unlocked_at)
		SELECT e.user_id,e.path_id,first_unit.slug,'current',0,now()
		FROM user_enrolled_paths e
		CROSS JOIN LATERAL (
			SELECT slug FROM course_units WHERE course_id=e.path_id AND NOT gated ORDER BY order_index LIMIT 1
		) first_unit WHERE e.user_id=$1
	`, userID); err != nil {
		return fmt.Errorf("unlock first focused course units: %w", err)
	}
	if _, err = tx.Exec(ctx, `
		INSERT INTO notifications(user_id,category,title,message,href,event_key)
		VALUES($1,'system','Learning path reset','Your curriculum progress was reset. The first task is unlocked again.','/dashboard','progress-reset')
		ON CONFLICT(user_id,event_key) DO UPDATE SET read_at=NULL, created_at=now(), message=EXCLUDED.message
	`, userID); err != nil {
		return fmt.Errorf("record reset notification: %w", err)
	}
	return tx.Commit(ctx)
}
