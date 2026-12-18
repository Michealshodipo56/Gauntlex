package httpserver

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/go-chi/chi/v5"
)

type terminalStub struct {
	request map[string]any
	status  int
	body    json.RawMessage
}

func (*terminalStub) Run(context.Context, sandbox.SubmitRequest) (*sandbox.Result, error) {
	panic("terminal must not run via the one-shot sandbox interface")
}

func (s *terminalStub) PlaygroundTerminal(_ context.Context, input any) (int, json.RawMessage, error) {
	s.request = input.(map[string]any)
	return s.status, s.body, nil
}

func terminalRequestFor(t *testing.T, s *Server, method, id, query, body, user string) *httptest.ResponseRecorder {
	t.Helper()
	r := httptest.NewRequest(method, "/api/playground/terminal"+query, strings.NewReader(body))
	ctx := r.Context()
	if user != "" {
		ctx = context.WithValue(ctx, userIDContextKey, user)
	}
	if id != "" {
		chiCtx := chi.NewRouteContext()
		chiCtx.URLParams.Add("terminalID", id)
		ctx = context.WithValue(ctx, chi.RouteCtxKey, chiCtx)
	}
	w := httptest.NewRecorder()
	s.handlePlaygroundTerminal(w, r.WithContext(ctx))
	return w
}

func TestPlaygroundTerminalAuthenticatedProxy(t *testing.T) {
	const id = "aa73e6ee-fea1-4d5e-826e-5fa7a3628d0b"
	stub := &terminalStub{status: http.StatusOK, body: json.RawMessage(`{"id":"` + id + `"}`)}
	s := &Server{runner: stub}
	call := func(m, sid, q, b string) *httptest.ResponseRecorder {
		return terminalRequestFor(t, s, m, sid, q, b, "learner-1")
	}
	w := call(http.MethodPost, "", "", `{"cols":80,"rows":20,"files":{"a.py":"print(1)"},"dirs":["src"]}`)
	if w.Code != http.StatusCreated || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("open: %d %v", w.Code, w.Header())
	}
	owner := sha256.Sum256([]byte("gauntlex-playground:learner-1"))
	if stub.request["owner"] != hex.EncodeToString(owner[:]) || stub.request["action"] != "open" {
		t.Fatalf("unexpected proxy envelope: %+v", stub.request)
	}
	stub.body = json.RawMessage(`{"id":"` + id + `","ran":true}`)
	w = call(http.MethodPost, "", "", `{"cols":80,"rows":20,"files":{"a.py":"print(1)"},"command":"python3 a.py"}`)
	if w.Code != http.StatusCreated || !strings.Contains(w.Body.String(), `"ran":true`) ||
		stub.request["action"] != "open" || stub.request["command"] != "python3 a.py" {
		t.Fatalf("open with quiet run: %d %s %+v", w.Code, w.Body, stub.request)
	}
	stub.body = json.RawMessage(`{"cursor":24,"data":"aGVsbG8=","closed":false}`)
	w = call(http.MethodGet, id, "?cursor=12&waitMs=900", "")
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "aGVsbG8=") || stub.request["cursor"] != uint64(12) || stub.request["waitMs"] != uint64(900) || stub.request["id"] != id {
		t.Fatalf("read: %d %s %+v", w.Code, w.Body, stub.request)
	}
	w = call(http.MethodPost, id, "", `{"data":"Aw=="}`)
	if w.Code != http.StatusOK || stub.request["data"] != "Aw==" || stub.request["action"] != "write" {
		t.Fatalf("write: %d %+v", w.Code, stub.request)
	}
	w = call(http.MethodPut, id, "", `{"cols":80,"rows":20,"files":{"a.py":"print(2)"},"dirs":["src"],"command":"python3 a.py"}`)
	if w.Code != http.StatusOK || stub.request["command"] != "python3 a.py" || stub.request["action"] != "restart" || stub.request["id"] != id {
		t.Fatalf("restart: %d %+v", w.Code, stub.request)
	}
	w = call(http.MethodDelete, id, "", "")
	if w.Code != http.StatusNoContent || w.Body.Len() != 0 || stub.request["action"] != "close" {
		t.Fatalf("close: %d %s %+v", w.Code, w.Body, stub.request)
	}
}

func TestPlaygroundTerminalRejectsUnknownIdentityAndInvalidCursor(t *testing.T) {
	stub := &terminalStub{}
	s := &Server{runner: stub}
	const id = "aa73e6ee-fea1-4d5e-826e-5fa7a3628d0b"
	var w *httptest.ResponseRecorder
	w = terminalRequestFor(t, s, http.MethodGet, id, "", "", "")
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("auth: %d", w.Code)
	}
	w = terminalRequestFor(t, s, http.MethodGet, id, "?cursor=-1", "", "learner")
	if w.Code != http.StatusBadRequest {
		t.Fatalf("cursor: %d", w.Code)
	}
	w = terminalRequestFor(t, s, http.MethodPost, "", "", `{"cols":80,"rows":20,"files":{},"owner":"alternate"}`, "learner")
	if w.Code != http.StatusBadRequest {
		t.Fatalf("unknown identity field: %d", w.Code)
	}
	w = terminalRequestFor(t, s, http.MethodGet, id, "?waitMs=1201", "", "learner")
	if w.Code != http.StatusBadRequest {
		t.Fatalf("wait time: %d", w.Code)
	}
	w = terminalRequestFor(t, s, http.MethodPut, id, "", `{"cols":80,"rows":20,"files":{},"command":"echo a\nls"}`, "learner")
	if w.Code != http.StatusBadRequest {
		t.Fatalf("multiline run command: %d", w.Code)
	}
	if stub.request != nil {
		t.Fatal("invalid request reached worker")
	}
}
