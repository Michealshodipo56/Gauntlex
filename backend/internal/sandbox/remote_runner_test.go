package sandbox

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRemoteRunnerContract(t *testing.T) {
	const token = "worker-secret"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/execute" {
			t.Errorf("path = %s", r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer "+token {
			t.Errorf("missing worker authorization")
		}
		var request SubmitRequest
		if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
			t.Fatal(err)
		}
		if request.Language != LanguageGo || request.Files["main.go"] == "" {
			t.Errorf("unexpected request: %#v", request)
		}
		_ = json.NewEncoder(w).Encode(Result{Passed: true, Stdout: "done", ExitCode: 0})
	}))
	defer server.Close()

	result, err := NewRemoteRunner(server.URL, token).Run(context.Background(), SubmitRequest{Language: LanguageGo, Mode: "run", Files: map[string]string{"main.go": "package main"}})
	if err != nil {
		t.Fatal(err)
	}
	if !result.Passed || result.Stdout != "done" {
		t.Fatalf("unexpected result: %#v", result)
	}
}

func TestRemoteRunnerReturnsSafeWorkerError(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusBadGateway)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "The E2B runtime template is unavailable."})
	}))
	defer server.Close()

	_, err := NewRemoteRunner(server.URL, "worker-secret").Run(context.Background(), SubmitRequest{Language: LanguageGo, Mode: "run", Files: map[string]string{"main.go": "package main"}})
	if err == nil || !strings.Contains(err.Error(), "runtime template is unavailable") {
		t.Fatalf("Run() error = %v", err)
	}
}

func TestRemoteRunnerReadiness(t *testing.T) {
	const token = "readiness-secret"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/ready" {
			t.Fatalf("path = %s", r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer "+token {
			t.Fatal("missing readiness authorization")
		}
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ready"})
	}))
	defer server.Close()

	if err := NewRemoteRunner(server.URL, token).Ready(context.Background()); err != nil {
		t.Fatalf("Ready() error = %v", err)
	}
}

func TestRemoteRunnerReadinessFailure(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "not_ready"})
	}))
	defer server.Close()

	if err := NewRemoteRunner(server.URL, "secret").Ready(context.Background()); err == nil {
		t.Fatal("Ready() accepted an unavailable worker")
	}
}
