package store

import (
	"encoding/json"
	"errors"
	"testing"
)

func TestInterruptedCoreAttemptReturnsSameAttemptUntilLeaseExpires(t *testing.T) {
	st, ctx := integrationStore(t)
	user := "recover-core"
	if err := st.EnsureProfile(ctx, user); err != nil {
		t.Fatal(err)
	}
	subject, err := st.SubjectBySlug(ctx, "hello")
	if err != nil {
		t.Fatal(err)
	}
	first, err := st.CreateSubmission(ctx, user, *subject, "go", json.RawMessage(`{"main.go":"package main"}`))
	if err != nil {
		t.Fatal(err)
	}
	if err := st.TransitionSubmission(ctx, user, first.ID, SubmissionSubmitted, SubmissionTesting); err != nil {
		t.Fatal(err)
	}
	pending, err := st.PendingSubmissionForUser(ctx, user, subject.Slug)
	if err != nil || pending.ID != first.ID {
		t.Fatalf("pending attempt missing: %+v %v", pending, err)
	}
	if _, err := st.CreateSubmission(ctx, user, *subject, "go", first.SourceFiles); !errors.Is(err, ErrSubjectLocked) {
		t.Fatalf("duplicate evaluation admitted: %v", err)
	}
	if err := st.RecoverStaleEvaluation(ctx, user, subject.Slug); err != nil {
		t.Fatal(err)
	}
	if pending, err = st.PendingSubmissionForUser(ctx, user, subject.Slug); err != nil || pending == nil {
		t.Fatalf("live attempt was released: %v", err)
	}
	if _, err := st.pool.Exec(ctx, `UPDATE submissions SET updated_at=now()-interval '91 seconds' WHERE id=$1`, first.ID); err != nil {
		t.Fatal(err)
	}
	if err := st.RecoverStaleEvaluation(ctx, user, subject.Slug); err != nil {
		t.Fatal(err)
	}
	if pending, err = st.PendingSubmissionForUser(ctx, user, subject.Slug); err != nil || pending != nil {
		t.Fatalf("stale attempt stayed pending: %+v %v", pending, err)
	}
	next, err := st.CreateSubmission(ctx, user, *subject, "go", first.SourceFiles)
	if err != nil || next.AttemptNumber != 2 {
		t.Fatalf("retry was blocked: %+v %v", next, err)
	}
}
