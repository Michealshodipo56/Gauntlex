package executionworker

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

type fakeRunner struct{}

func (fakeRunner) Run(_ context.Context, _ sandbox.SubmitRequest) (*sandbox.Result, error) {
	return &sandbox.Result{Passed: true, Stdout: "ok", ExitCode: 0}, nil
}

func TestExecuteAuthenticationAndValidation(t *testing.T) {
	token := strings.Repeat("a", 32)
	handler := New(fakeRunner{}, token, 1).Handler()
	unauthorized := httptest.NewRecorder()
	handler.ServeHTTP(unauthorized, httptest.NewRequest(http.MethodPost, "/execute", strings.NewReader(`{}`)))
	if unauthorized.Code != http.StatusUnauthorized {
		t.Fatalf("unauthorized status = %d", unauthorized.Code)
	}

	request := httptest.NewRequest(http.MethodPost, "/execute", strings.NewReader(`{"language":"go","mode":"run","files":{"main.go":"package main"}}`))
	request.Header.Set("Authorization", "Bearer "+token)
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", response.Code, response.Body.String())
	}
	if !strings.Contains(response.Body.String(), `"stdout":"ok"`) {
		t.Fatalf("unexpected body %s", response.Body.String())
	}
}
