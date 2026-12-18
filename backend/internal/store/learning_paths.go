package store

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
)

type LearningPaths struct {
	ActivePath    string   `json:"activePath"`
	EnrolledPaths []string `json:"enrolledPaths"`
}

var ErrUsernameTaken = errors.New("username already taken")

// Public lookups exclude no users; saves exclude only the authenticated owner.
func (s *Store) UsernameAvailable(ctx context.Context, username, owner string) (bool, error) {
	var available bool
	err := s.pool.QueryRow(ctx, `SELECT NOT EXISTS (SELECT 1 FROM profiles WHERE lower(username)=$1 AND ($2='' OR user_id<>$2))`, username, owner).Scan(&available)
	return available, err
}

func (s *Store) ensureUsernameAvailable(ctx context.Context, username, owner string) error {
	if username == "" {
		return nil
	}
	available, err := s.UsernameAvailable(ctx, username, owner)
	if err != nil {
		return err
	}
	if !available {
		return ErrUsernameTaken
	}
	return nil
}

func ValidLearningPath(id string) bool {
	return id == "full-stack" || id == "typescript" || IsAuthoredCourse(id)
}

func (s *Store) LearningPaths(ctx context.Context, userID string) (*LearningPaths, error) {
	state := &LearningPaths{EnrolledPaths: []string{}}
	err := s.pool.QueryRow(ctx, `SELECT active_path FROM user_learning_paths WHERE user_id=$1`, userID).Scan(&state.ActivePath)
	if err != nil && err != pgx.ErrNoRows {
		return nil, err
	}
	rows, err := s.pool.Query(ctx, `SELECT path_id FROM user_enrolled_paths WHERE user_id=$1 ORDER BY enrolled_at,path_id`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var path string
		if err := rows.Scan(&path); err != nil {
			return nil, err
		}
		state.EnrolledPaths = append(state.EnrolledPaths, path)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return state, nil
}

// Selecting a curriculum does not modify its existing tasks or progress.
func (s *Store) SelectLearningPath(ctx context.Context, userID, path, firstName, lastName, username string) error {
	if !ValidLearningPath(path) {
		return fmt.Errorf("this curriculum is not available yet")
	}
	username = strings.ToLower(strings.TrimSpace(username))
	if err := s.ensureUsernameAvailable(ctx, username, userID); err != nil {
		return err
	}
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return err
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if username != "" {
		_, err = tx.Exec(ctx, `UPDATE profiles SET username=$2, display_name=$3, updated_at=now() WHERE user_id=$1`, userID, username, strings.TrimSpace(firstName+" "+lastName))
		if err != nil {
			return err
		}
	}
	_, err = tx.Exec(ctx, `INSERT INTO user_learning_paths(user_id,active_path) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET active_path=EXCLUDED.active_path,updated_at=now()`, userID, path)
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO user_enrolled_paths(user_id,path_id) VALUES($1,$2) ON CONFLICT(user_id,path_id) DO UPDATE SET last_opened_at=now()`, userID, path); err != nil {
		return err
	}
	if path != "full-stack" {
		if _, err = tx.Exec(ctx, `INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,unlocked_at) SELECT $1,$2,slug,'current',now() FROM course_units WHERE course_id=$2 AND NOT gated ORDER BY order_index LIMIT 1 ON CONFLICT(user_id,course_id,unit_slug) DO NOTHING`, userID, path); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}
