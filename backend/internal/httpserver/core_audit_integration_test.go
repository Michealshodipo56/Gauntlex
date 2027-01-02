package httpserver

import (
	"context"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/ai"
	"github.com/Michealshodipo56/gauntlex/backend/internal/curriculum"
	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

type invalidAuditProvider struct{}

func (invalidAuditProvider) Complete(context.Context, ai.CompleteRequest) (*ai.CompleteResponse, error) {
	return &ai.CompleteResponse{Content: `{"passed":"true","feedback":"invalid response"}`}, nil
}

func TestCoreAuditUnavailableCannotAwardMastery(t *testing.T) {
	f := newShellFixture(t)
	if _, err := f.store.SyncFormalTestAvailability(f.ctx, func(subject store.Subject) bool { return subject.Slug == "hello" }); err != nil {
		t.Fatal(err)
	}
	if err := f.store.SelectLearningPath(f.ctx, f.user, "full-stack", "", "", ""); err != nil {
		t.Fatal(err)
	}
	subject, err := f.store.SubjectBySlug(f.ctx, "hello")
	if err != nil {
		t.Fatal(err)
	}
	root := t.TempDir()
	path := filepath.Join(root, strings.TrimPrefix(subject.ReadmePath, "01/"))
	if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(path, []byte("# QA Hello\nDisplay a greeting."), 0600); err != nil {
		t.Fatal(err)
	}
	f.server.curriculum = curriculum.NewResolver(root)
	f.runner.override = &sandbox.Result{Passed: true, ExitCode: 0}
	response := f.call(f.server.handleSubmit, nil, submitRequest{SubjectSlug: "hello", Files: map[string]string{"main.go": "package main\nfunc main(){}"}})
	if response.Code != http.StatusCreated {
		t.Fatalf("submit %d %s", response.Code, response.Body.String())
	}
	submission := decodeSubmission(t, response)
	if submission.Audit == nil {
		t.Fatal("audit missing")
	}
	for _, client := range []ai.Client{nil, invalidAuditProvider{}} {
		f.server.ai = client
		res := f.call(f.server.handleAuditAnswer, map[string]string{"auditID": submission.Audit.ID}, map[string]string{"questionId": submission.Audit.Questions[0].ID, "answer": "This is long enough but is not a real technical explanation."})
		if res.Code != http.StatusServiceUnavailable {
			t.Fatalf("ungraded audit=%d want 503: %s", res.Code, res.Body.String())
		}
		saved, err := f.store.AuditSessionForUser(f.ctx, f.user, submission.Audit.ID)
		if err != nil || len(saved.Answers) != 0 {
			t.Fatalf("ungraded answer saved: %+v %v", saved, err)
		}
		progress, err := f.store.ProgressForUser(f.ctx, f.user)
		if err != nil || len(progress.Completed) != 0 || progress.XP != 0 {
			t.Fatalf("ungraded progress %+v %v", progress, err)
		}
	}
	// A malformed pass verdict and an oversized answer are refused before grading.
	response = f.call(f.server.handleAuditAnswer, map[string]string{"auditID": submission.Audit.ID}, map[string]string{"questionId": submission.Audit.Questions[0].ID, "answer": strings.Repeat("x", 9000)})
	if response.Code != http.StatusBadRequest {
		t.Fatalf("oversize answer=%d", response.Code)
	}
}
