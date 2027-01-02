package store

import (
	"context"
	"encoding/json"
	"errors"

	"fmt"
	"github.com/jackc/pgx/v5"
)

func (s *Store) EnsurePlatformStateSchema(ctx context.Context) error {
	const q = `
		CREATE TABLE IF NOT EXISTS user_platform_state (
			user_id text PRIMARY KEY,
			state jsonb NOT NULL DEFAULT '{}'::jsonb,
			updated_at timestamptz NOT NULL DEFAULT now()
		)`
	if _, err := s.pool.Exec(ctx, q); err != nil {
		return fmt.Errorf("ensure platform state schema: %w", err)
	}
	return nil
}

func (s *Store) PlatformState(ctx context.Context, userID string) (json.RawMessage, error) {
	const q = `SELECT state FROM user_platform_state WHERE user_id = $1`
	var state json.RawMessage
	err := s.pool.QueryRow(ctx, q, userID).Scan(&state)
	if errors.Is(err, pgx.ErrNoRows) {
		return json.RawMessage(`{}`), nil
	}
	if err != nil {
		return nil, err
	}
	return state, nil
}

func (s *Store) SavePlatformState(ctx context.Context, userID string, state json.RawMessage) error {
	if !json.Valid(state) {
		return fmt.Errorf("invalid platform state")
	}
	const q = `
		INSERT INTO user_platform_state (user_id, state, updated_at)
		VALUES ($1, $2, now())
		ON CONFLICT (user_id) DO UPDATE SET state = EXCLUDED.state, updated_at = now()`
	if _, err := s.pool.Exec(ctx, q, userID, state); err != nil {
		return fmt.Errorf("save platform state: %w", err)
	}
	return nil
}
