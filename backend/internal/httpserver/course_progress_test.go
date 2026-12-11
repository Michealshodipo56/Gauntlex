package httpserver

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/go-chi/chi/v5"
)

func courseProgressRequest(courseID, unitSlug string) *http.Request {
	request := httptest.NewRequest(http.MethodPost, "/api/courses/"+courseID+"/units/"+unitSlug+"/complete", nil)
	route := chi.NewRouteContext()
	route.URLParams.Add("courseID", courseID)
	route.URLParams.Add("unitSlug", unitSlug)
	ctx := context.WithValue(request.Context(), chi.RouteCtxKey, route)
	ctx = context.WithValue(ctx, userIDContextKey, "learner")
	return request.WithContext(ctx)
}

func TestPythonCheckRejectsLegacyAndLearnerOwnedTests(t *testing.T) {
	server := &Server{}
	for _, tc := range []struct {
		slug, body string
		status     int
	}{
		{"python-hello-world-3fefd876a", `{}`, http.StatusNotFound},
		{"python-001-hello", `{`, http.StatusBadRequest},
		{"python-001-hello", `{"files":{"tests/test_main.py":"# fake","main.py":"# source"}}`, http.StatusBadRequest},
	} {
		request := courseProgressRequest("python", tc.slug)
		request.Body = io.NopCloser(strings.NewReader(tc.body))
		response := httptest.NewRecorder()
		server.handleCheckPythonUnit(response, request)
		if response.Code != tc.status {
			t.Fatalf("%s: got %d, want %d", tc.slug, response.Code, tc.status)
		}
	}
}

func TestCourseCompletionRejectsUnknownCatalogEntries(t *testing.T) {
	server := &Server{}
	for _, request := range []*http.Request{
		courseProgressRequest("python", "python-not-real"),
		courseProgressRequest("typescript", "typescript-not-real"),
		courseProgressRequest("ruby", "ruby-first"),
	} {
		response := httptest.NewRecorder()
		server.handleCompleteCourseUnit(response, request)
		if response.Code != http.StatusNotFound {
			t.Fatalf("got %d for %s", response.Code, request.URL.Path)
		}
	}
}

func TestTypeScriptCompletionRequiresServerChecksAndUnlocksOnPass(t *testing.T) {
	f := newShellFixture(t)
	if err := f.store.SelectLearningPath(f.ctx, f.user, "typescript", "", "", ""); err != nil {
		t.Fatal(err)
	}
	params := map[string]string{"courseID": "typescript", "unitSlug": "typescript-b1-1"}
	complete := func(code string) *httptest.ResponseRecorder {
		return f.call(f.server.handleCompleteCourseUnit, params, map[string]any{"files": map[string]string{"main.ts": code}})
	}
	if response := complete("// run succeeded"); response.Code != http.StatusBadRequest {
		t.Fatalf("run-only completion: %d %s", response.Code, response.Body.String())
	}
	f.runner.override = &sandbox.Result{ExitCode: 1}
	if response := complete("let username: string = ''; "); response.Code != http.StatusUnprocessableEntity {
		t.Fatalf("incorrect source: %d %s", response.Code, response.Body.String())
	}
	progress, err := f.store.CourseProgressForUser(f.ctx, f.user, "typescript")
	if err != nil || len(progress.Completed) != 0 || progress.Current != "typescript-b1-1" {
		t.Fatalf("incorrect solution unlocked next task: %+v %v", progress, err)
	}
	f.runner.override = &sandbox.Result{Passed: true, ExitCode: 0}
	if response := complete("let username: string = 'Ada';"); response.Code != http.StatusOK {
		t.Fatalf("correct source: %d %s", response.Code, response.Body.String())
	}
	progress, err = f.store.CourseProgressForUser(f.ctx, f.user, "typescript")
	if err != nil || len(progress.Completed) != 1 || progress.Current != "typescript-b1-2" {
		t.Fatalf("passing checks did not unlock next task: %+v %v", progress, err)
	}
}
