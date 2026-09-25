package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

type Profile struct {
	UserID        string    `json:"userId"`
	Username      string    `json:"username"`
	DisplayName   string    `json:"displayName"`
	Email         string    `json:"email"`
	AvatarURL     string    `json:"avatarUrl"`
	Bio           string    `json:"bio"`
	PublicProfile bool      `json:"publicProfile"`
	ShowProgress  bool      `json:"showProgress"`
	CreatedAt     time.Time `json:"createdAt"`
}

type Preferences struct {
	Theme                   string          `json:"theme"`
	LearningNotifications   bool            `json:"learningNotifications"`
	AssignmentNotifications bool            `json:"assignmentNotifications"`
	MentionNotifications    bool            `json:"mentionNotifications"`
	ProductNotifications    bool            `json:"productNotifications"`
	LearningPreferences     json.RawMessage `json:"learningPreferences"`
}

type Note struct {
	ID        string    `json:"id"`
	TaskSlug  string    `json:"taskSlug,omitempty"`
	Title     string    `json:"title"`
	Content   string    `json:"content"`
	Folder    string    `json:"folder"`
	Starred   bool      `json:"starred"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type Notification struct {
	ID        string     `json:"id"`
	Category  string     `json:"category"`
	Title     string     `json:"title"`
	Message   string     `json:"message"`
	Href      string     `json:"href,omitempty"`
	ReadAt    *time.Time `json:"readAt,omitempty"`
	CreatedAt time.Time  `json:"createdAt"`
}

func (s *Store) EnsureProfile(ctx context.Context, userID string) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, `INSERT INTO profiles(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING`, userID); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) VALUES($1,'system','Welcome to Gauntlex','Your account is ready. Start with the first available curriculum task.','/curriculum','welcome') ON CONFLICT(user_id,event_key) DO NOTHING`, userID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) Profile(ctx context.Context, userID string) (*Profile, error) {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, err
	}
	var p Profile
	err := s.pool.QueryRow(ctx, `SELECT user_id, COALESCE(username,''), display_name, email, avatar_url, bio, public_profile, show_progress, created_at FROM profiles WHERE user_id=$1`, userID).
		Scan(&p.UserID, &p.Username, &p.DisplayName, &p.Email, &p.AvatarURL, &p.Bio, &p.PublicProfile, &p.ShowProgress, &p.CreatedAt)
	return &p, err
}

func (s *Store) SaveProfile(ctx context.Context, p Profile) error {
	_, err := s.pool.Exec(ctx, `INSERT INTO profiles(user_id,username,display_name,email,avatar_url,bio,public_profile,show_progress,updated_at)
	VALUES($1,NULLIF($2,''),$3,$4,$5,$6,$7,$8,now()) ON CONFLICT(user_id) DO UPDATE SET username=EXCLUDED.username,display_name=EXCLUDED.display_name,email=EXCLUDED.email,avatar_url=EXCLUDED.avatar_url,bio=EXCLUDED.bio,public_profile=EXCLUDED.public_profile,show_progress=EXCLUDED.show_progress,updated_at=now()`, p.UserID, p.Username, p.DisplayName, p.Email, p.AvatarURL, p.Bio, p.PublicProfile, p.ShowProgress)
	return err
}

func (s *Store) DeleteUserData(ctx context.Context, userID string) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	for _, query := range []string{`DELETE FROM guide_messages WHERE user_id=$1`, `DELETE FROM attempts WHERE user_id=$1`, `DELETE FROM user_progress WHERE user_id=$1`, `DELETE FROM user_platform_state WHERE user_id=$1`, `DELETE FROM profiles WHERE user_id=$1`} {
		if _, err = tx.Exec(ctx, query, userID); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (s *Store) UserPreferences(ctx context.Context, userID string) (*Preferences, error) {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, err
	}
	_, _ = s.pool.Exec(ctx, `INSERT INTO user_preferences(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING`, userID)
	var p Preferences
	err := s.pool.QueryRow(ctx, `SELECT theme,learning_notifications,assignment_notifications,mention_notifications,product_notifications,learning_preferences FROM user_preferences WHERE user_id=$1`, userID).
		Scan(&p.Theme, &p.LearningNotifications, &p.AssignmentNotifications, &p.MentionNotifications, &p.ProductNotifications, &p.LearningPreferences)
	return &p, err
}

func (s *Store) SaveUserPreferences(ctx context.Context, userID string, p Preferences) error {
	if len(p.LearningPreferences) == 0 {
		p.LearningPreferences = json.RawMessage(`{}`)
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO user_preferences(user_id,theme,learning_notifications,assignment_notifications,mention_notifications,product_notifications,learning_preferences,updated_at)
	VALUES($1,$2,$3,$4,$5,$6,$7,now()) ON CONFLICT(user_id) DO UPDATE SET theme=EXCLUDED.theme,learning_notifications=EXCLUDED.learning_notifications,assignment_notifications=EXCLUDED.assignment_notifications,mention_notifications=EXCLUDED.mention_notifications,product_notifications=EXCLUDED.product_notifications,learning_preferences=EXCLUDED.learning_preferences,updated_at=now()`, userID, p.Theme, p.LearningNotifications, p.AssignmentNotifications, p.MentionNotifications, p.ProductNotifications, p.LearningPreferences)
	return err
}

func (s *Store) Notes(ctx context.Context, userID string) ([]Note, error) {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, err
	}
	rows, err := s.pool.Query(ctx, `SELECT id,COALESCE(task_slug,''),title,content,folder,starred,created_at,updated_at FROM notes WHERE user_id=$1 ORDER BY updated_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []Note{}
	for rows.Next() {
		var n Note
		if err := rows.Scan(&n.ID, &n.TaskSlug, &n.Title, &n.Content, &n.Folder, &n.Starred, &n.CreatedAt, &n.UpdatedAt); err != nil {
			return nil, err
		}
		items = append(items, n)
	}
	return items, rows.Err()
}

func (s *Store) SaveNote(ctx context.Context, userID string, n Note) (*Note, error) {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, err
	}
	if n.ID == "" {
		err := s.pool.QueryRow(ctx, `INSERT INTO notes(user_id,task_slug,title,content,folder,starred) VALUES($1,NULLIF($2,''),$3,$4,$5,$6) RETURNING id,created_at,updated_at`, userID, n.TaskSlug, n.Title, n.Content, n.Folder, n.Starred).Scan(&n.ID, &n.CreatedAt, &n.UpdatedAt)
		return &n, err
	}
	err := s.pool.QueryRow(ctx, `UPDATE notes SET task_slug=NULLIF($3,''),title=$4,content=$5,folder=$6,starred=$7,updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING created_at,updated_at`, n.ID, userID, n.TaskSlug, n.Title, n.Content, n.Folder, n.Starred).Scan(&n.CreatedAt, &n.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, fmt.Errorf("note not found")
	}
	return &n, err
}

func (s *Store) DeleteNote(ctx context.Context, userID, noteID string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM notes WHERE id=$1 AND user_id=$2`, noteID, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("note not found")
	}
	return nil
}

func (s *Store) Notifications(ctx context.Context, userID string, limit, offset int) ([]Notification, int, error) {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, 0, err
	}
	if limit < 1 || limit > 100 {
		limit = 30
	}
	if offset < 0 {
		offset = 0
	}
	var unread int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM notifications WHERE user_id=$1 AND read_at IS NULL`, userID).Scan(&unread); err != nil {
		return nil, 0, err
	}
	rows, err := s.pool.Query(ctx, `SELECT id,category,title,message,COALESCE(href,''),read_at,created_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`, userID, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	items := []Notification{}
	for rows.Next() {
		var n Notification
		if err := rows.Scan(&n.ID, &n.Category, &n.Title, &n.Message, &n.Href, &n.ReadAt, &n.CreatedAt); err != nil {
			return nil, 0, err
		}
		items = append(items, n)
	}
	return items, unread, rows.Err()
}

func (s *Store) MarkNotificationRead(ctx context.Context, userID, id string) error {
	_, err := s.pool.Exec(ctx, `UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2`, id, userID)
	return err
}
func (s *Store) MarkAllNotificationsRead(ctx context.Context, userID string) error {
	_, err := s.pool.Exec(ctx, `UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL`, userID)
	return err
}

type LeaderboardEntry struct {
	UserID      string `json:"userId"`
	Username    string `json:"username"`
	DisplayName string `json:"displayName"`
	AvatarURL   string `json:"avatarUrl"`
	XP          int    `json:"xp"`
	Completed   int    `json:"completed"`
}

type SpecialEvent struct {
	ID          string     `json:"id"`
	Title       string     `json:"title"`
	Description string     `json:"description"`
	Difficulty  string     `json:"difficulty"`
	RewardXP    int        `json:"rewardXp"`
	StartsAt    time.Time  `json:"startsAt"`
	EndsAt      *time.Time `json:"endsAt,omitempty"`
}

func (s *Store) ActiveSpecialEvent(ctx context.Context) (*SpecialEvent, error) {
	var e SpecialEvent
	err := s.pool.QueryRow(ctx, `SELECT id,title,description,difficulty,reward_xp,starts_at,ends_at FROM special_events WHERE published=true AND starts_at<=now() AND (ends_at IS NULL OR ends_at>now()) ORDER BY starts_at DESC LIMIT 1`).Scan(&e.ID, &e.Title, &e.Description, &e.Difficulty, &e.RewardXP, &e.StartsAt, &e.EndsAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &e, err
}

func (s *Store) RecordExecution(ctx context.Context, userID, language string, files json.RawMessage, stdout, stderr string, exitCode int, timedOut bool, durationMS int64) error {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return err
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO execution_runs(user_id,language,source_files,stdout,stderr,exit_code,timed_out,duration_ms) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, userID, language, files, stdout, stderr, exitCode, timedOut, durationMS)
	return err
}

type PlaygroundShare struct {
	ID        string     `json:"id"`
	Language  string     `json:"language"`
	Code      string     `json:"code"`
	ExpiresAt *time.Time `json:"expiresAt,omitempty"`
	CreatedAt time.Time  `json:"createdAt"`
}

func (s *Store) CreatePlaygroundShare(ctx context.Context, userID, language, code string) (*PlaygroundShare, error) {
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, err
	}
	var share PlaygroundShare
	err := s.pool.QueryRow(ctx, `INSERT INTO playground_shares(owner_user_id,language,code,expires_at) VALUES($1,$2,$3,now()+interval '30 days') RETURNING id,language,code,expires_at,created_at`, userID, language, code).Scan(&share.ID, &share.Language, &share.Code, &share.ExpiresAt, &share.CreatedAt)
	return &share, err
}
func (s *Store) PlaygroundShare(ctx context.Context, id string) (*PlaygroundShare, error) {
	var share PlaygroundShare
	err := s.pool.QueryRow(ctx, `SELECT id,language,code,expires_at,created_at FROM playground_shares WHERE id=$1 AND (expires_at IS NULL OR expires_at>now())`, id).Scan(&share.ID, &share.Language, &share.Code, &share.ExpiresAt, &share.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &share, err
}

func (s *Store) SubmissionAwaitingAudit(ctx context.Context, userID, submissionID string) (bool, error) {
	var exists bool
	err := s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM submissions WHERE id=$1 AND user_id=$2 AND status='awaiting_audit')`, submissionID, userID).Scan(&exists)
	return exists, err
}

func (s *Store) FinishAudit(ctx context.Context, userID, submissionID, feedback string, passed bool) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var subjectID, slug string
	if err = tx.QueryRow(ctx, `SELECT s.subject_id,sub.slug FROM submissions s JOIN subjects sub ON sub.id=s.subject_id WHERE s.id=$1 AND s.user_id=$2 AND s.status='awaiting_audit' FOR UPDATE`, submissionID, userID).Scan(&subjectID, &slug); err != nil {
		return err
	}
	status := "audit_failed"
	if passed {
		status = "passed"
	}
	if _, err = tx.Exec(ctx, `UPDATE submissions SET status=$3,updated_at=now() WHERE id=$1 AND user_id=$2`, submissionID, userID, status); err != nil {
		return err
	}
	if passed {
		if _, err = tx.Exec(ctx, `INSERT INTO user_progress(user_id,subject_id,status,attempts,updated_at) VALUES($1,$2,'completed',1,now()) ON CONFLICT(user_id,subject_id) DO UPDATE SET status='completed',updated_at=now()`, userID, subjectID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `INSERT INTO xp_events(user_id,source,source_id,amount) VALUES($1,'task',$2,150) ON CONFLICT DO NOTHING`, userID, subjectID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) VALUES($1,'progress','Task passed','You passed the audit for '||$2||' and earned 150 XP.','/tasks/'||$2,'task-passed-'||$3) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, slug, subjectID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `WITH current_order AS (SELECT t.order_index ti,p.order_index pi,s.order_index si FROM subjects s JOIN phases p ON p.id=s.phase_id JOIN tracks t ON t.id=p.track_id WHERE s.id=$2), next_subject AS (SELECT s.id FROM subjects s JOIN phases p ON p.id=s.phase_id JOIN tracks t ON t.id=p.track_id,current_order c WHERE (t.order_index,p.order_index,s.order_index)>(c.ti,c.pi,c.si) ORDER BY t.order_index,p.order_index,s.order_index LIMIT 1) INSERT INTO user_progress(user_id,subject_id,status) SELECT $1,id,'unlocked' FROM next_subject ON CONFLICT(user_id,subject_id) DO NOTHING`, userID, subjectID); err != nil {
			return err
		}
	}
	_ = feedback
	return tx.Commit(ctx)
}

func (s *Store) Leaderboard(ctx context.Context, userID string) ([]LeaderboardEntry, int, error) {
	rows, err := s.pool.Query(ctx, `SELECT p.user_id,COALESCE(p.username,''),p.display_name,p.avatar_url,COALESCE(x.xp,0)::int,COALESCE(c.completed,0)::int FROM profiles p LEFT JOIN (SELECT user_id,sum(amount) xp FROM xp_events GROUP BY user_id)x USING(user_id) LEFT JOIN (SELECT user_id,count(*) completed FROM user_progress WHERE status='completed' GROUP BY user_id)c USING(user_id) WHERE p.public_profile=true ORDER BY COALESCE(x.xp,0) DESC,p.created_at ASC LIMIT 100`)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	items := []LeaderboardEntry{}
	rank := 0
	for rows.Next() {
		var e LeaderboardEntry
		if err := rows.Scan(&e.UserID, &e.Username, &e.DisplayName, &e.AvatarURL, &e.XP, &e.Completed); err != nil {
			return nil, 0, err
		}
		items = append(items, e)
		if e.UserID == userID {
			rank = len(items)
		}
	}
	return items, rank, rows.Err()
}
