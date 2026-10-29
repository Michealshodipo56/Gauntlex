package store

import (
	"context"
	"fmt"
)

// SyncFormalTestAvailability makes trusted server-owned test availability the
// source of truth for the released sequential curriculum. Imported subjects
// without a formal suite remain in the catalog, but cannot enter progression.
func (s *Store) SyncFormalTestAvailability(ctx context.Context, supports func(Subject) bool) (int, error) {
	rows, err := s.pool.Query(ctx, `SELECT id,phase_id,slug,title,order_index,readme_path,COALESCE(audit_path,''),has_automated_tests,optional,confidence FROM subjects`)
	if err != nil {
		return 0, fmt.Errorf("load curriculum release candidates: %w", err)
	}
	var subjects []Subject
	for rows.Next() {
		var subject Subject
		if err = rows.Scan(&subject.ID, &subject.PhaseID, &subject.Slug, &subject.Title, &subject.OrderIndex, &subject.ReadmePath, &subject.AuditPath, &subject.HasAutomatedTests, &subject.Optional, &subject.Confidence); err != nil {
			rows.Close()
			return 0, err
		}
		subjects = append(subjects, subject)
	}
	rows.Close()
	if err = rows.Err(); err != nil {
		return 0, err
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	released := 0
	subjectIDs := make([]string, 0, len(subjects))
	testAvailability := make([]bool, 0, len(subjects))
	for _, subject := range subjects {
		available := supports(subject)
		if available && !subject.Optional {
			released++
		}
		subjectIDs = append(subjectIDs, subject.ID)
		testAvailability = append(testAvailability, available)
	}
	// Keep startup bounded when the database is remote. Updating every subject
	// individually adds one network round trip per curriculum item and made the
	// API unavailable for minutes as the catalog grew.
	if len(subjectIDs) > 0 {
		if _, err = tx.Exec(ctx, `
			UPDATE subjects AS subject
			SET has_automated_tests=availability.available
			FROM unnest($1::uuid[],$2::boolean[]) AS availability(id,available)
			WHERE subject.id=availability.id
		`, subjectIDs, testAvailability); err != nil {
			return 0, err
		}
	}

	// Never leave a learner stranded on an imported task that cannot be
	// evaluated. Passed history is retained; unfinished unreleased work locks.
	if _, err = tx.Exec(ctx, `UPDATE user_progress up SET status='locked',updated_at=now() FROM subjects s WHERE s.id=up.subject_id AND s.optional=false AND s.has_automated_tests=false AND up.status<>'passed'`); err != nil {
		return 0, err
	}

	// Give every existing learner the first dependency-satisfied released task
	// when they do not already have active released work.
	_, err = tx.Exec(ctx, `
		WITH users AS (
			SELECT user_id FROM profiles
			UNION
			SELECT DISTINCT user_id FROM user_progress
		), candidates AS (
			SELECT users.user_id, candidate.id subject_id
			FROM users
			CROSS JOIN LATERAL (
				SELECT s.id
				FROM subjects s
				JOIN phases p ON p.id=s.phase_id
				JOIN tracks t ON t.id=p.track_id
				WHERE s.optional=false AND s.has_automated_tests=true
				  AND NOT EXISTS (
					SELECT 1 FROM user_progress done
					WHERE done.user_id=users.user_id AND done.subject_id=s.id AND done.status='passed'
				  )
				  AND NOT EXISTS (
					SELECT 1
					FROM subject_prerequisites sp
					JOIN subjects prerequisite ON prerequisite.id=sp.prerequisite_id
					LEFT JOIN user_progress passed ON passed.user_id=users.user_id AND passed.subject_id=sp.prerequisite_id
					WHERE sp.subject_id=s.id
					  AND prerequisite.optional=false
					  AND prerequisite.has_automated_tests=true
					  AND COALESCE(passed.status,'locked')<>'passed'
				  )
				ORDER BY t.order_index,p.order_index,s.order_index
				LIMIT 1
			) candidate
			WHERE NOT EXISTS (
				SELECT 1 FROM user_progress active
				JOIN subjects active_subject ON active_subject.id=active.subject_id
				WHERE active.user_id=users.user_id
				  AND active_subject.optional=false
				  AND active_subject.has_automated_tests=true
				  AND active.status IN ('current','submitted','testing','test_failed','awaiting_audit','audit_in_progress','audit_failed')
			)
		)
		INSERT INTO user_progress(user_id,subject_id,status,attempts,unlocked_at)
		SELECT user_id,subject_id,'current',0,now() FROM candidates
		ON CONFLICT(user_id,subject_id) DO UPDATE
		SET status=CASE WHEN user_progress.status='passed' THEN 'passed' ELSE 'current' END,
		    unlocked_at=COALESCE(user_progress.unlocked_at,now()),updated_at=now()
	`)
	if err != nil {
		return 0, err
	}
	if err = tx.Commit(ctx); err != nil {
		return 0, err
	}
	return released, nil
}

func (s *Store) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}
