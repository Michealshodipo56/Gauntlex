package store

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type CourseUnitSeed struct {
	Slug         string
	SourceID     string
	Title        string
	ModuleNumber int
	OrderIndex   int
	SourceKind   string
	SourceURL    string
	Gated        bool
	GateReason   string
}

// SyncCourseCatalog makes the trusted catalog embedded in the API binary the
// recovery source for focused-course metadata. Migrations remain the normal
// installation path; this reconciliation repairs missing or legacy rows when a
// deployment and its database migration ledger have drifted apart.
func (s *Store) SyncCourseCatalog(ctx context.Context, courseID, version string, units []CourseUnitSeed) error {
	if courseID == "" || version == "" || len(units) == 0 {
		return fmt.Errorf("course catalog identity and units are required")
	}
	slugs := make([]string, len(units))
	for index, unit := range units {
		if unit.Slug == "" || unit.SourceID == "" || unit.Title == "" || unit.ModuleNumber < 1 || unit.OrderIndex < 1 || (unit.SourceKind != "local" && unit.SourceKind != "external") {
			return fmt.Errorf("invalid %s catalog unit at index %d", courseID, index)
		}
		slugs[index] = unit.Slug
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if _, err = tx.Exec(ctx, `
		INSERT INTO archived_course_progress(user_id,course_id,unit_slug,curriculum_version,snapshot)
		SELECT user_id,course_id,unit_slug,$3,to_jsonb(p)
		FROM user_course_progress p
		WHERE course_id=$1 AND NOT (unit_slug=ANY($2))
		ON CONFLICT DO NOTHING`, courseID, slugs, version); err != nil {
		return fmt.Errorf("archive stale %s progress: %w", courseID, err)
	}
	if _, err = tx.Exec(ctx, `DELETE FROM user_course_progress WHERE course_id=$1 AND NOT (unit_slug=ANY($2))`, courseID, slugs); err != nil {
		return fmt.Errorf("remove stale %s progress: %w", courseID, err)
	}
	if _, err = tx.Exec(ctx, `DELETE FROM course_units WHERE course_id=$1 AND NOT (slug=ANY($2))`, courseID, slugs); err != nil {
		return fmt.Errorf("remove stale %s catalog rows: %w", courseID, err)
	}
	// Move retained rows out of the live sequence before assigning authoritative
	// order indexes, avoiding transient unique-index collisions during repairs.
	if _, err = tx.Exec(ctx, `UPDATE course_units SET order_index=order_index+1000000 WHERE course_id=$1`, courseID); err != nil {
		return fmt.Errorf("prepare %s catalog ordering: %w", courseID, err)
	}

	batch := &pgx.Batch{}
	for _, unit := range units {
		batch.Queue(`
			INSERT INTO course_units(course_id,slug,source_id,title,module_number,order_index,source_kind,source_url,gated,gate_reason)
			VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
			ON CONFLICT(course_id,slug) DO UPDATE SET
				source_id=EXCLUDED.source_id,
				title=EXCLUDED.title,
				module_number=EXCLUDED.module_number,
				order_index=EXCLUDED.order_index,
				source_kind=EXCLUDED.source_kind,
				source_url=EXCLUDED.source_url,
				gated=EXCLUDED.gated,
				gate_reason=EXCLUDED.gate_reason`, courseID, unit.Slug, unit.SourceID, unit.Title, unit.ModuleNumber, unit.OrderIndex, unit.SourceKind, unit.SourceURL, unit.Gated, unit.GateReason)
	}
	results := tx.SendBatch(ctx, batch)
	for range units {
		if _, err = results.Exec(); err != nil {
			_ = results.Close()
			return fmt.Errorf("sync %s catalog: %w", courseID, err)
		}
	}
	if err = results.Close(); err != nil {
		return fmt.Errorf("close %s catalog batch: %w", courseID, err)
	}
	if _, err = tx.Exec(ctx, `DELETE FROM user_course_progress p USING course_units cu WHERE cu.course_id=p.course_id AND cu.slug=p.unit_slug AND cu.gated AND p.course_id=$1 AND p.status='current'`, courseID); err != nil {
		return fmt.Errorf("lock gated %s units: %w", courseID, err)
	}
	// Every enrolled learner with no unlocked unit gets the first unit they have
	// not completed and that can be evaluated. This seeds new courses and also
	// repairs a learner whose current unit was gated or removed.
	if _, err = tx.Exec(ctx, `
		INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,unlocked_at)
		SELECT enrolled.user_id,$1,next_unit.slug,'current',now()
		FROM user_enrolled_paths enrolled
		CROSS JOIN LATERAL (
			SELECT cu.slug FROM course_units cu
			WHERE cu.course_id=$1 AND NOT cu.gated AND NOT EXISTS (
				SELECT 1 FROM user_course_progress done
				WHERE done.user_id=enrolled.user_id AND done.course_id=$1 AND done.unit_slug=cu.slug AND done.status='completed')
			ORDER BY cu.order_index LIMIT 1
		) next_unit
		WHERE enrolled.path_id=$1 AND NOT EXISTS (
			SELECT 1 FROM user_course_progress open
			WHERE open.user_id=enrolled.user_id AND open.course_id=$1 AND open.status='current')
		ON CONFLICT(user_id,course_id,unit_slug) DO NOTHING`, courseID); err != nil {
		return fmt.Errorf("initialize %s progress: %w", courseID, err)
	}
	return tx.Commit(ctx)
}
