package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func integrationStore(t *testing.T) (*Store, context.Context) {
	t.Helper()
	baseURL := os.Getenv("TEST_DATABASE_URL")
	if baseURL == "" {
		t.Skip("TEST_DATABASE_URL is not configured")
	}
	ctx := context.Background()
	admin, err := pgxpool.New(ctx, baseURL)
	if err != nil {
		t.Fatal(err)
	}
	schema := fmt.Sprintf("gauntlex_test_%d", time.Now().UnixNano())
	if _, err = admin.Exec(ctx, `CREATE SCHEMA `+schema); err != nil {
		admin.Close()
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = admin.Exec(context.Background(), `DROP SCHEMA IF EXISTS `+schema+` CASCADE`)
		admin.Close()
	})

	parsed, err := url.Parse(baseURL)
	if err != nil {
		t.Fatal(err)
	}
	query := parsed.Query()
	query.Set("search_path", schema)
	parsed.RawQuery = query.Encode()
	st, err := New(ctx, parsed.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(st.Close)
	if err = st.ApplyMigrations(ctx, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	if _, err = st.SyncFormalTestAvailability(ctx, func(subject Subject) bool {
		return subject.Slug == "hello" || subject.Slug == "displayp"
	}); err != nil {
		t.Fatal(err)
	}
	return st, ctx
}

func createTestingSubmission(t *testing.T, ctx context.Context, st *Store, userID string) (*Submission, Subject) {
	t.Helper()
	if err := st.EnsureProfile(ctx, userID); err != nil {
		t.Fatal(err)
	}
	hello, err := st.SubjectBySlug(ctx, "hello")
	if err != nil {
		t.Fatal(err)
	}
	submission, err := st.CreateSubmission(ctx, userID, *hello, "go", json.RawMessage(`{"main.go":"package main"}`))
	if err != nil {
		t.Fatal(err)
	}
	if submission.AttemptNumber != 1 || submission.Status != SubmissionSubmitted {
		t.Fatalf("unexpected first submission: %#v", submission)
	}
	if err = st.TransitionSubmission(ctx, userID, submission.ID, SubmissionSubmitted, SubmissionTesting); err != nil {
		t.Fatal(err)
	}
	submission.Status = SubmissionTesting
	return submission, *hello
}

func TestLearningLoopDatabaseFlow(t *testing.T) {
	st, ctx := integrationStore(t)

	t.Run("locked task cannot be submitted", func(t *testing.T) {
		userID := "integration-locked"
		if err := st.EnsureProfile(ctx, userID); err != nil {
			t.Fatal(err)
		}
		display, err := st.SubjectBySlug(ctx, "displayp")
		if err != nil {
			t.Fatal(err)
		}
		allowed, err := st.CanAccessSubject(ctx, userID, display.ID)
		if err != nil || allowed {
			t.Fatalf("locked task access: allowed=%v err=%v", allowed, err)
		}
		_, err = st.CreateSubmission(ctx, userID, *display, "go", json.RawMessage(`{"main.go":"package main"}`))
		if !errors.Is(err, ErrSubjectLocked) {
			t.Fatalf("locked submission error = %v", err)
		}
	})

	t.Run("formal test failure keeps next task locked", func(t *testing.T) {
		userID := "integration-test-failure"
		submission, hello := createTestingSubmission(t, ctx, st, userID)
		if err := st.RecordFormalResult(ctx, userID, *submission, false, 1, false, 12, "safe failure", json.RawMessage(`{"private":"details"}`)); err != nil {
			t.Fatal(err)
		}
		progress, err := st.ProgressForUser(ctx, userID)
		if err != nil {
			t.Fatal(err)
		}
		if progress.Current != hello.Slug || progress.Attempts[hello.Slug] != 1 || progress.XP != 0 {
			t.Fatalf("unexpected failed progress: %#v", progress)
		}
		if contains(progress.Unlocked, "displayp") {
			t.Fatal("next task unlocked after failed formal tests")
		}
	})

	t.Run("audit failure keeps completion locked", func(t *testing.T) {
		userID := "integration-audit-failure"
		submission, _ := createTestingSubmission(t, ctx, st, userID)
		if err := st.RecordFormalResult(ctx, userID, *submission, true, 0, false, 10, "passed tests", json.RawMessage(`{}`)); err != nil {
			t.Fatal(err)
		}
		submission.Status = SubmissionAwaitingAudit
		session, err := st.CreateAuditSession(ctx, userID, *submission, []AuditQuestion{{ID: "q1", Prompt: "Explain the implementation."}})
		if err != nil {
			t.Fatal(err)
		}
		if _, err = st.AuditSessionForUser(ctx, "another-user", session.ID); !errors.Is(err, ErrAuditNotFound) {
			t.Fatalf("audit ownership was not enforced: %v", err)
		}
		updated, err := st.SaveAuditAnswer(ctx, userID, session.ID, AuditAnswer{QuestionID: "q1", Answer: "incorrect reasoning", Passed: false, Feedback: "review it"}, true, false, "review it")
		if err != nil || updated.Status != "failed" {
			t.Fatalf("audit failure: session=%#v err=%v", updated, err)
		}
		progress, err := st.ProgressForUser(ctx, userID)
		if err != nil {
			t.Fatal(err)
		}
		if len(progress.Completed) != 0 || progress.XP != 0 || contains(progress.Unlocked, "displayp") {
			t.Fatalf("audit failure changed completion: %#v", progress)
		}
	})

	t.Run("audit pass completes once and unlocks next", func(t *testing.T) {
		userID := "integration-audit-pass"
		submission, hello := createTestingSubmission(t, ctx, st, userID)
		if err := st.RecordFormalResult(ctx, userID, *submission, true, 0, false, 11, "passed tests", json.RawMessage(`{}`)); err != nil {
			t.Fatal(err)
		}
		submission.Status = SubmissionAwaitingAudit
		session, err := st.CreateAuditSession(ctx, userID, *submission, []AuditQuestion{{ID: "q1", Prompt: "Explain the implementation."}})
		if err != nil {
			t.Fatal(err)
		}
		answer := AuditAnswer{QuestionID: "q1", Answer: "correct implementation reasoning", Passed: true, Feedback: "clear"}
		updated, err := st.SaveAuditAnswer(ctx, userID, session.ID, answer, true, true, "clear")
		if err != nil || updated.Status != "passed" {
			t.Fatalf("audit pass: session=%#v err=%v", updated, err)
		}
		// Replaying a completed request must be harmless.
		if _, err = st.SaveAuditAnswer(ctx, userID, session.ID, answer, true, true, "clear"); err != nil {
			t.Fatalf("idempotent replay failed: %v", err)
		}
		progress, err := st.ProgressForUser(ctx, userID)
		if err != nil {
			t.Fatal(err)
		}
		if !contains(progress.Completed, hello.Slug) || !contains(progress.Unlocked, "displayp") || progress.XP != 150 {
			t.Fatalf("unexpected completed progress: %#v", progress)
		}
		var xpEvents, completionEvents, notifications int
		if err = st.pool.QueryRow(ctx, `SELECT count(*) FROM xp_events WHERE user_id=$1 AND source_id=$2`, userID, hello.ID).Scan(&xpEvents); err != nil {
			t.Fatal(err)
		}
		if err = st.pool.QueryRow(ctx, `SELECT count(*) FROM learning_events WHERE user_id=$1 AND event_key=$2`, userID, "task-passed-"+hello.ID).Scan(&completionEvents); err != nil {
			t.Fatal(err)
		}
		if err = st.pool.QueryRow(ctx, `SELECT count(*) FROM notifications WHERE user_id=$1 AND event_key IN ($2,$3)`, userID, "task-passed-"+hello.ID, "task-unlocked-"+subjectID(t, ctx, st, "displayp")).Scan(&notifications); err != nil {
			t.Fatal(err)
		}
		if xpEvents != 1 || completionEvents != 1 || notifications != 2 {
			t.Fatalf("non-idempotent completion: xp=%d events=%d notifications=%d", xpEvents, completionEvents, notifications)
		}
	})

	t.Run("reset progress returns to the first unlocked task", func(t *testing.T) {
		userID := "integration-reset-progress"
		submission, hello := createTestingSubmission(t, ctx, st, userID)
		if err := st.RecordFormalResult(ctx, userID, *submission, true, 0, false, 11, "passed tests", json.RawMessage(`{}`)); err != nil {
			t.Fatal(err)
		}
		submission.Status = SubmissionAwaitingAudit
		session, err := st.CreateAuditSession(ctx, userID, *submission, []AuditQuestion{{ID: "q1", Prompt: "Explain the implementation."}})
		if err != nil {
			t.Fatal(err)
		}
		if _, err = st.SaveAuditAnswer(ctx, userID, session.ID, AuditAnswer{QuestionID: "q1", Answer: "correct implementation reasoning", Passed: true, Feedback: "clear"}, true, true, "clear"); err != nil {
			t.Fatal(err)
		}
		if err := st.ResetUserProgress(ctx, userID); err != nil {
			t.Fatal(err)
		}
		progress, err := st.ProgressForUser(ctx, userID)
		if err != nil {
			t.Fatal(err)
		}
		if progress.Current != hello.Slug || len(progress.Completed) != 0 || progress.XP != 0 || progress.Attempts[hello.Slug] != 0 {
			t.Fatalf("unexpected reset progress: %#v", progress)
		}
		if contains(progress.Unlocked, "displayp") {
			t.Fatal("next task remained unlocked after reset")
		}
		var leftover int
		if err = st.pool.QueryRow(ctx, `SELECT count(*) FROM submissions WHERE user_id=$1`, userID).Scan(&leftover); err != nil {
			t.Fatal(err)
		}
		if leftover != 0 {
			t.Fatalf("submissions remained after reset: %d", leftover)
		}
	})
}

func subjectID(t *testing.T, ctx context.Context, st *Store, slug string) string {
	t.Helper()
	subject, err := st.SubjectBySlug(ctx, slug)
	if err != nil {
		t.Fatal(err)
	}
	return subject.ID
}

func contains(items []string, wanted string) bool {
	for _, item := range items {
		if strings.EqualFold(item, wanted) {
			return true
		}
	}
	return false
}
