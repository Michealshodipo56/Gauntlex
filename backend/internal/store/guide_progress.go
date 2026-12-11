package store

import (
	"context"
	"time"
)

type GuideTaskProgress struct {
	Course    string    `json:"course"`
	Title     string    `json:"title"`
	Slug      string    `json:"slug"`
	Status    string    `json:"status"`
	Attempts  int       `json:"attempts"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// GuideProgress only reads the authenticated learner's live task metadata.
// No profiles, code, audit prompts, hidden results, or arbitrary client IDs
// are ever part of this query or sent to the Guide model.
func (s *Store) GuideProgress(ctx context.Context, userID, question, openedSlug string) ([]GuideTaskProgress, error) {
	rows, err := s.pool.Query(ctx, `
	WITH owned_tasks AS (
	 SELECT 'full-stack' AS course, subject.title, subject.slug,
	  CASE WHEN progress.status='passed' THEN 'completed' ELSE progress.status END AS status,
	  progress.attempts, COALESCE(progress.passed_at, progress.updated_at) AS changed
	 FROM user_progress progress JOIN subjects subject ON subject.id=progress.subject_id
	 WHERE progress.user_id=$1 AND progress.status<>'locked' AND subject.has_automated_tests=true
	 UNION ALL
	 SELECT units.course_id, units.title, units.slug,
	  COALESCE(CASE WHEN subs.status IN ('in_progress','submitted','testing','test_failed','awaiting_audit','audit_in_progress','audit_failed')
	   THEN CASE WHEN subs.status='in_progress' THEN 'submitted' ELSE subs.status END END, progress.status),
	  progress.attempts, COALESCE(progress.completed_at, GREATEST(progress.updated_at, subs.updated_at))
	 FROM user_course_progress progress
	 JOIN course_units units ON units.course_id=progress.course_id AND units.slug=progress.unit_slug
	 LEFT JOIN LATERAL (
	  SELECT status, updated_at FROM submissions
	  WHERE user_id=$1 AND course_id=units.course_id AND unit_slug=units.slug
	  ORDER BY attempt_number DESC LIMIT 1
	 ) subs ON progress.status='current'
	 WHERE progress.user_id=$1 AND progress.status<>'locked' AND NOT units.gated
	), ranked AS (
	 SELECT *, row_number() OVER (
	  PARTITION BY course,(status='completed')
	  ORDER BY (slug=$3) DESC,
	    ((length(title)>3 AND position(lower(title) in lower($2))>0)
	      OR position(lower(slug) in lower($2))>0) DESC,
	    changed DESC, slug
	 ) AS n FROM owned_tasks
	)
	SELECT course,title,slug,status,attempts,changed FROM ranked
	WHERE n <= CASE WHEN status='completed' THEN 3 ELSE 2 END
	ORDER BY course,(status='completed'),n`, userID, question, openedSlug)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []GuideTaskProgress{}
	for rows.Next() {
		var p GuideTaskProgress
		if err := rows.Scan(&p.Course, &p.Title, &p.Slug, &p.Status, &p.Attempts, &p.UpdatedAt); err != nil {
			return nil, err
		}
		result = append(result, p)
	}
	return result, rows.Err()
}

func (s *Store) GuideTypeScriptUnit(ctx context.Context, userID, slug string) (string, error) {
	var title string
	err := s.pool.QueryRow(ctx, `
	SELECT units.title FROM course_units units
	JOIN user_course_progress p ON p.course_id=units.course_id AND p.unit_slug=units.slug AND p.user_id=$1
	JOIN user_learning_paths a ON a.user_id=p.user_id AND a.active_path=units.course_id
	WHERE units.course_id='typescript' AND units.slug=$2 AND NOT units.gated AND p.status IN ('current','completed')
	`, userID, slug).Scan(&title)
	return title, err
}
