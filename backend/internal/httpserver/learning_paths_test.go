package httpserver

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestLearningPathValidation(t *testing.T) {
	server := &Server{}
	for _, body := range []string{
		`{`,
		`{"path":"unknown"}`,
		`{"path":"full-stack","firstName":"Ada"}`,
		`{"path":"full-stack","firstName":"Ada","lastName":"Lovelace","username":""}`,
		`{"path":"full-stack","firstName":"Ada","lastName":"Lovelace","username":"a b"}`,
	} {
		request := httptest.NewRequest(http.MethodPut, "/api/me/learning-paths", strings.NewReader(body))
		request = request.WithContext(context.WithValue(request.Context(), userIDContextKey, "learner"))
		response := httptest.NewRecorder()
		server.handleSelectLearningPath(response, request)
		if response.Code != http.StatusBadRequest {
			t.Errorf("body %s: got %d", body, response.Code)
		}
	}
}

func TestLearningPathsRequireIdentity(t *testing.T) {
	server := &Server{}
	for _, handler := range []http.HandlerFunc{server.handleLearningPaths, server.handleSelectLearningPath} {
		response := httptest.NewRecorder()
		handler(response, httptest.NewRequest(http.MethodGet, "/api/me/learning-paths", nil))
		if response.Code != http.StatusUnauthorized {
			t.Fatalf("got %d", response.Code)
		}
	}
}

func TestTypeScriptSelectionIsPaused(t *testing.T) {
	server := &Server{}
	request := httptest.NewRequest(http.MethodPut, "/api/me/learning-paths", strings.NewReader(`{"path":"typescript"}`))
	request = request.WithContext(context.WithValue(request.Context(), userIDContextKey, "learner"))
	response := httptest.NewRecorder()
	server.handleSelectLearningPath(response, request)
	if response.Code != http.StatusLocked {
		t.Fatalf("paused course selection: %d %s", response.Code, response.Body.String())
	}
}

func TestTypeScriptCourseGuideIsPaused(t *testing.T) {
	server := &Server{}
	request := httptest.NewRequest(http.MethodPost, "/api/guide", strings.NewReader(`{"message":"Help","mode":"course","subjectSlug":"typescript-b1-1"}`))
	request = request.WithContext(context.WithValue(request.Context(), userIDContextKey, "learner"))
	response := httptest.NewRecorder()
	server.handleGuide(response, request)
	if response.Code != http.StatusLocked {
		t.Fatalf("paused course guide: %d %s", response.Code, response.Body.String())
	}
}
