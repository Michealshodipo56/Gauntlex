package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

var (
	ErrCourseNotEnrolled   = errors.New("course is not enrolled")
	ErrCourseUnitLocked    = errors.New("course unit is locked")
	ErrCourseUnitUnchecked = errors.New("pass formal evaluation and the audit before completing this challenge")
	ErrTypeScriptUnchecked = errors.New("pass this TypeScript unit's server checks before completing it")
)

func (s *Store) ActiveLearningPath(ctx context.Context, userID string) (string, error) {
	var path string
	err := s.pool.QueryRow(ctx, `SELECT active_path FROM user_learning_paths WHERE user_id=$1`, userID).Scan(&path)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return path, err
}

func (s *Store) CourseProgressForUser(ctx context.Context, userID, courseID string) (*ProgressSnapshot, error) {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, err
	}
	var enrolled bool
	if err := s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM user_enrolled_paths WHERE user_id=$1 AND path_id=$2)`, userID, courseID).Scan(&enrolled); err != nil {
		return nil, err
	}
	if !enrolled {
		return nil, ErrCourseNotEnrolled
	}
	if _, err := s.pool.Exec(ctx, `INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,unlocked_at) SELECT $1,$2,slug,'current',now() FROM course_units WHERE course_id=$2 AND NOT gated ORDER BY order_index LIMIT 1 ON CONFLICT(user_id,course_id,unit_slug) DO NOTHING`, userID, courseID); err != nil {
		return nil, err
	}
	snapshot := &ProgressSnapshot{Completed: []string{}, Submitted: []string{}, AuditPassed: []string{}, Unlocked: []string{}, Locked: []string{}, Attempts: map[string]int{}, CompletedAt: map[string]string{}, RecentActivity: []LearningActivity{}, Submissions: map[string]SubmissionSummary{}, Achievements: []string{}, PendingAudits: map[string]string{}, Gated: map[string]string{}, UpdatedAt: time.Unix(0, 0)}
	rows, err := s.pool.Query(ctx, `SELECT cu.slug,cu.title,cu.gated,cu.gate_reason,COALESCE(ucp.status,'locked'),COALESCE(ucp.attempts,0),ucp.completed_at,COALESCE(ucp.updated_at,to_timestamp(0)) FROM course_units cu LEFT JOIN user_course_progress ucp ON ucp.course_id=cu.course_id AND ucp.unit_slug=cu.slug AND ucp.user_id=$1 WHERE cu.course_id=$2 ORDER BY cu.order_index`, userID, courseID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var slug, title, gateReason, status string
		var gated bool
		var attempts int
		var completedAt *time.Time
		var updated time.Time
		if err := rows.Scan(&slug, &title, &gated, &gateReason, &status, &attempts, &completedAt, &updated); err != nil {
			return nil, err
		}
		if gated {
			snapshot.Gated[slug] = gateReason
			snapshot.Locked = append(snapshot.Locked, slug)
			snapshot.Attempts[slug] = 0
			continue
		}
		snapshot.Total++
		snapshot.Attempts[slug] = attempts
		if updated.After(snapshot.UpdatedAt) {
			snapshot.UpdatedAt = updated
		}
		switch status {
		case "completed":
			snapshot.Completed = append(snapshot.Completed, slug)
			if completedAt != nil {
				snapshot.CompletedAt[slug] = completedAt.Format(time.RFC3339)
				snapshot.RecentActivity = append(snapshot.RecentActivity, LearningActivity{Type: "course_unit_completed", Slug: slug, Title: title, CreatedAt: *completedAt})
			}
		case "current":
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
	for left, right := 0, len(snapshot.RecentActivity)-1; left < right; left, right = left+1, right-1 {
		snapshot.RecentActivity[left], snapshot.RecentActivity[right] = snapshot.RecentActivity[right], snapshot.RecentActivity[left]
	}
	if len(snapshot.RecentActivity) > 12 {
		snapshot.RecentActivity = snapshot.RecentActivity[:12]
	}
	_ = s.pool.QueryRow(ctx, `SELECT COALESCE(sum(duration_ms),0)/1000 FROM execution_runs WHERE user_id=$1 AND language=$2`, userID, CourseExecutionLanguage(courseID)).Scan(&snapshot.CodingSeconds)
	_ = s.pool.QueryRow(ctx, `SELECT COALESCE(sum(x.amount),0) FROM xp_events x JOIN course_units cu ON x.source_id=cu.course_id||':'||cu.slug WHERE x.user_id=$1 AND x.source='course-unit' AND cu.course_id=$2`, userID, courseID).Scan(&snapshot.XP)
	var activeDays []time.Time
	dayRows, dayErr := s.pool.Query(ctx, `SELECT DISTINCT date_trunc('day',completed_at) FROM user_course_progress WHERE user_id=$1 AND course_id=$2 AND completed_at IS NOT NULL ORDER BY 1 DESC`, userID, courseID)
	if dayErr == nil {
		for dayRows.Next() {
			var day time.Time
			if dayRows.Scan(&day) == nil {
				activeDays = append(activeDays, day)
			}
		}
		dayRows.Close()
	}
	if IsAuthoredCourse(courseID) {
		if err := s.addAuthoredAuditProgress(ctx, userID, courseID, snapshot); err != nil {
			return nil, err
		}
	}
	snapshot.Streak = consecutiveDayCount(activeDays, time.Now())
	return snapshot, nil
}

func (s *Store) CompleteCourseUnit(ctx context.Context, userID, courseID, slug string) error {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return err
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var active string
	if err = tx.QueryRow(ctx, `SELECT active_path FROM user_learning_paths WHERE user_id=$1 FOR UPDATE`, userID).Scan(&active); err != nil {
		return err
	}
	if active != courseID {
		return ErrCourseNotEnrolled
	}
	var status string
	var checksPassed bool
	if err = tx.QueryRow(ctx, `SELECT status,checks_passed FROM user_course_progress WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3 FOR UPDATE`, userID, courseID, slug).Scan(&status, &checksPassed); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrCourseUnitLocked
		}
		return err
	}
	if status == "completed" {
		return tx.Commit(ctx)
	}
	if status != "current" {
		return ErrCourseUnitLocked
	}
	if IsAuthoredCourse(courseID) {
		return ErrCourseUnitUnchecked
	}
	if courseID == "typescript" && !checksPassed {
		return ErrTypeScriptUnchecked
	}
	if _, err = tx.Exec(ctx, `UPDATE user_course_progress SET status='completed',attempts=attempts+1,completed_at=COALESCE(completed_at,now()),updated_at=now() WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3`, userID, courseID, slug); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO xp_events(user_id,source,source_id,amount) VALUES($1,'course-unit',$2,25) ON CONFLICT(user_id,source,source_id) DO NOTHING`, userID, courseID+":"+slug); err != nil {
		return err
	}
	var nextSlug, nextTitle string
	err = tx.QueryRow(ctx, `SELECT slug,title FROM course_units WHERE course_id=$1 AND order_index>(SELECT order_index FROM course_units WHERE course_id=$1 AND slug=$2) ORDER BY order_index LIMIT 1`, courseID, slug).Scan(&nextSlug, &nextTitle)
	if err == nil {
		if _, err = tx.Exec(ctx, `INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,unlocked_at) VALUES($1,$2,$3,'current',now()) ON CONFLICT(user_id,course_id,unit_slug) DO UPDATE SET status=CASE WHEN user_course_progress.status='completed' THEN 'completed' ELSE 'current' END,unlocked_at=COALESCE(user_course_progress.unlocked_at,now()),updated_at=now()`, userID, courseID, nextSlug); err != nil {
			return err
		}
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	var title string
	if err = tx.QueryRow(ctx, `SELECT title FROM course_units WHERE course_id=$1 AND slug=$2`, courseID, slug).Scan(&title); err != nil {
		return err
	}
	notificationHref := "/progress"
	if nextSlug != "" {
		notificationHref = "/courses/" + courseID + "/tasks/" + nextSlug
	}
	courseName := "TypeScript"
	if _, err = tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) VALUES($1,'progress',$2,$3,$4,$5) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, courseName+" unit completed", "You completed "+title+" and earned 25 XP.", notificationHref, "course-unit-"+courseID+"-"+slug); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) RecordCourseUnitCheck(ctx context.Context, userID, courseID, slug string, passed bool) error {
	result, err := s.pool.Exec(ctx, `UPDATE user_course_progress SET checks_passed=$4,attempts=attempts+1,updated_at=now() WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3 AND status IN ('current','completed') AND EXISTS(SELECT 1 FROM user_learning_paths WHERE user_id=$1 AND active_path=$2)`, userID, courseID, slug, passed)
	if err != nil {
		return err
	}
	if result.RowsAffected() == 0 {
		return ErrCourseUnitLocked
	}
	return nil
}

func (s *Store) EnsureActiveCourse(ctx context.Context, userID, courseID string) error {
	active, err := s.ActiveLearningPath(ctx, userID)
	if err != nil {
		return err
	}
	if active != courseID {
		return fmt.Errorf("%w: active course is %q", ErrCourseNotEnrolled, active)
	}
	return nil
}
