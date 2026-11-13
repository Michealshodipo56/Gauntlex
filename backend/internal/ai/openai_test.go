package ai

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestOpenAICompatibleClientReturnsTrimmedContent(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if got := r.Header.Get("Authorization"); got != "Bearer test-key" {
			t.Fatalf("authorization header = %q", got)
		}
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprint(w, `{"choices":[{"message":{"role":"assistant","content":"  Try checking the loop condition.  "}}]}`)
	}))
	defer server.Close()

	client := &openAIClient{apiKey: "test-key", apiURL: server.URL, model: "test-model", httpClient: server.Client()}
	response, err := client.Complete(context.Background(), CompleteRequest{Messages: []Message{{Role: "user", Content: "Help"}}})
	if err != nil {
		t.Fatalf("Complete() error = %v", err)
	}
	if response.Content != "Try checking the loop condition." {
		t.Fatalf("content = %q", response.Content)
	}
}

func TestOpenAICompatibleClientRejectsEmptyContent(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprint(w, `{"choices":[{"message":{"role":"assistant","content":"   "}}]}`)
	}))
	defer server.Close()

	client := &openAIClient{apiURL: server.URL, model: "test-model", httpClient: server.Client()}
	_, err := client.Complete(context.Background(), CompleteRequest{})
	if err == nil || !strings.Contains(err.Error(), "empty message") {
		t.Fatalf("Complete() error = %v, want empty message error", err)
	}
}

func TestOpenAICompatibleClientReturnsProviderError(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusTooManyRequests)
		fmt.Fprint(w, `{"error":{"message":"rate limited"}}`)
	}))
	defer server.Close()

	client := &openAIClient{apiURL: server.URL, model: "test-model", httpClient: server.Client()}
	_, err := client.Complete(context.Background(), CompleteRequest{})
	if err == nil || !strings.Contains(err.Error(), "rate limited") {
		t.Fatalf("Complete() error = %v, want provider error", err)
	}
}

func TestEvoMapClientUsesAllowedModelID(t *testing.T) {
	for _, configured := range []string{"", "evomap-deepseek-v4-flash", "deepseek-v4-flash"} {
		client, ok := NewEvoMapClient("test-key", configured).(*openAIClient)
		if !ok {
			t.Fatal("EvoMap client has unexpected implementation")
		}
		if client.model != "evomap-gpt-5.6-sol" {
			t.Fatalf("model = %q, want evomap-gpt-5.6-sol", client.model)
		}
	}

	client, ok := NewEvoMapClient("test-key", "evomap-gpt-5.6-terra").(*openAIClient)
	if !ok {
		t.Fatal("EvoMap client has unexpected implementation")
	}
	if client.model != "evomap-gpt-5.6-terra" {
		t.Fatalf("explicit model = %q, want evomap-gpt-5.6-terra", client.model)
	}
}
