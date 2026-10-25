package store

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
)

type LearningPaths struct {
	ActivePath string `json:"activePath"`
}

// Only Full Stack is released. Future curricula must be enabled explicitly.
func ValidLearningPath(id string) bool { return id == "full-stack" }

func (s *Store) LearningPaths(ctx context.Context, userID string) (*LearningPaths, error) {
	state := &LearningPaths{}
	err := s.pool.QueryRow(ctx, `SELECT active_path FROM user_learning_paths WHERE user_id=$1`, userID).Scan(&state.ActivePath)
	if err == pgx.ErrNoRows {
		return state, nil
	}
	if err != nil {
		return nil, err
	}
	return state, nil
}

// Selecting a curriculum does not modify its existing tasks or progress.
func (s *Store) SelectLearningPath(ctx context.Context, userID, path, firstName, lastName, username string) error {
	if !ValidLearningPath(path) {
		return fmt.Errorf("this curriculum is not available yet")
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
	return tx.Commit(ctx)
}
