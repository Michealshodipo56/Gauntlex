package sandbox

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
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
