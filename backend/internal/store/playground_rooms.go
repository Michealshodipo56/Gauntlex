package store

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

const maxActivePlaygroundRooms = 4

var ErrPlaygroundRoomQuota = errors.New("too many active playground rooms")

type PlaygroundRoom struct {
	Revision  int64             `json:"revision"`
	Files     map[string]string `json:"files"`
	Dirs      []string          `json:"dirs"`
	ExpiresAt time.Time         `json:"expiresAt"`
}

func scanPlaygroundRoom(row pgx.Row) (*PlaygroundRoom, error) {
	var room PlaygroundRoom
	err := row.Scan(&room.Revision, &room.Files, &room.Dirs, &room.ExpiresAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &room, nil
}

func (s *Store) CreatePlaygroundRoom(ctx context.Context, owner string, digest []byte, files map[string]string, dirs []string) (*PlaygroundRoom, error) {
	// Clear a small batch of expired rooms on normal creation traffic. Expiration
	// is enforced independently in every read/write, regardless of cleanup.
	_, _ = s.pool.Exec(ctx, `DELETE FROM playground_rooms WHERE token_digest IN
		(SELECT token_digest FROM playground_rooms WHERE expires_at <= now()
		 ORDER BY expires_at LIMIT 32 FOR UPDATE SKIP LOCKED)`)
	if err := s.EnsureProfile(ctx, owner); err != nil {
		return nil, err
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	// Serialize creations for an owner so parallel requests cannot pass the
	// same durable quota check independently.
	var profile string
	if err := tx.QueryRow(ctx, `SELECT user_id FROM profiles WHERE user_id=$1 FOR UPDATE`, owner).Scan(&profile); err != nil {
		return nil, err
	}
	room, err := scanPlaygroundRoom(tx.QueryRow(ctx, `
		INSERT INTO playground_rooms(token_digest,owner_user_id,files,dirs)
		SELECT $1,$2,$3,$4 WHERE (
			SELECT count(*) FROM playground_rooms WHERE owner_user_id=$2 AND expires_at>now()
		) < $5 RETURNING revision,files,dirs,expires_at`, digest, owner, files, dirs, maxActivePlaygroundRooms))
	if err != nil {
		return nil, err
	}
	if room == nil {
		return nil, ErrPlaygroundRoomQuota
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return room, nil
}

func (s *Store) PlaygroundRoom(ctx context.Context, digest []byte, after int64) (*PlaygroundRoom, error) {
	return scanPlaygroundRoom(s.pool.QueryRow(ctx, `SELECT revision,
		CASE WHEN revision=$2 THEN NULL ELSE files END,
		CASE WHEN revision=$2 THEN NULL ELSE dirs END, expires_at
		FROM playground_rooms WHERE token_digest=$1 AND expires_at>now()`, digest, after))
}

// UpdatePlaygroundRoom atomically accepts exactly the revision the writer saw.
// On conflict the caller gets the latest snapshot for a three-way merge.
func (s *Store) UpdatePlaygroundRoom(ctx context.Context, digest []byte, previous int64, files map[string]string, dirs []string) (*PlaygroundRoom, bool, error) {
	room, err := scanPlaygroundRoom(s.pool.QueryRow(ctx, `UPDATE playground_rooms SET
		revision=revision + CASE WHEN files<>$3 OR dirs<>$4 THEN 1 ELSE 0 END,
		files=$3, dirs=$4
		WHERE token_digest=$1 AND revision=$2 AND expires_at>now()
		RETURNING revision,files,dirs,expires_at`, digest, previous, files, dirs))
	if err != nil || room != nil {
		return room, false, err
	}
	room, err = s.PlaygroundRoom(ctx, digest, 0)
	return room, room != nil, err
}
