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
	"time"
)

type guestTerminalStub struct {
	terminalStub
	guestCalls int
}

func (s *guestTerminalStub) GuestPlaygroundTerminal(ctx context.Context, input any) (int, json.RawMessage, error) {
	s.guestCalls++
	return s.PlaygroundTerminal(ctx, input)
}

func TestGuestTerminalRoutesStaySeparateFromAccountAndWorkerOwner(t *testing.T) {
	const route = "/api/playground/guest"
	const body = `{"cols":80,"rows":20,"files":{"a.py":"print(1)"}}`
	worker := &guestTerminalStub{terminalStub: terminalStub{status: 200, body: json.RawMessage(`{"id":"aa73e6ee-fea1-4d5e-826e-5fa7a3628d0b"}`)}}
	s := New(nil, nil, worker, nil, "", "https://auth.example.invalid")
	send := func(path, token, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		w := httptest.NewRecorder()
		s.ServeHTTP(w, req)
		return w
	}
	issued := send(route, "", "{}")
	var grant struct {
		Token     string
		ExpiresAt int64
	}
	if issued.Code != 201 || issued.Header().Get("Cache-Control") != "no-store" || json.Unmarshal(issued.Body.Bytes(), &grant) != nil || len(grant.Token) != 43 || grant.ExpiresAt <= time.Now().UnixMilli() {
		t.Fatalf("mint failed: %d", issued.Code)
	}
	if w := send(route+"/terminal", "", body); w.Code != 401 {
		t.Fatalf("anonymous request: %d", w.Code)
	}
	if w := send("/api/playground/terminal", grant.Token, body); w.Code != 401 {
		t.Fatalf("guest bearer gained account access: %d", w.Code)
	}
	if w := send(route+"/terminal", grant.Token, `{"owner":"other","cols":80,"rows":20,"files":{}}`); w.Code != 400 {
		t.Fatalf("owner accepted: %d", w.Code)
	}
	if w := send(route+"/terminal", grant.Token, body); w.Code != 201 {
		t.Fatalf("open failed: %d %s", w.Code, w.Body.String())
	}
	key := sha256.Sum256([]byte("gauntlex-playground-guest:" + grant.Token))
	if worker.guestCalls != 1 || worker.request["owner"] != hex.EncodeToString(key[:]) || worker.request["action"] != "open" {
		t.Fatal("unexpected guest worker dispatch")
	}
}

func TestGuestGuardRateLimitExpirationAndForwardedHeader(t *testing.T) {
	now := time.Unix(1000, 0)
	guard := newPlaygroundGuestGuard()
	guard.now = func() time.Time { return now }
	request := httptest.NewRequest(http.MethodPost, "/api/playground/guest", nil)
	request.Header.Set("Content-Type", "application/json")
	request.RemoteAddr = "192.0.2.10:12345"
	request.Header.Set("X-Gauntlex-Client-IP", "203.0.113.10")
	var token string
	for i := 0; i <= guestMintPerNetwork; i++ {
		w := httptest.NewRecorder()
		guard.issue(w, request)
		if i < guestMintPerNetwork {
			var grant struct{ Token string }
			if w.Code != 201 || json.Unmarshal(w.Body.Bytes(), &grant) != nil {
				t.Fatalf("mint %d: %d", i, w.Code)
			}
			token = grant.Token
		} else if w.Code != 429 {
			t.Fatalf("rate limit: %d", w.Code)
		}
	}
	if got := guard.network(request); got != "192.0.2.10" {
		t.Fatalf("trusted header from direct client: %s", got)
	}
	request.Header.Set("Authorization", "Bearer "+token)
	for i := 0; i <= guestOpenPerNetwork; i++ {
		w := httptest.NewRecorder()
		_, ok := guard.authorize(w, request, true)
		if i < guestOpenPerNetwork && !ok || i == guestOpenPerNetwork && (ok || w.Code != 429) {
			t.Fatalf("allocation %d: %t %d", i, ok, w.Code)
		}
	}
	now = now.Add(guestTokenLifetime)
	w := httptest.NewRecorder()
	if _, ok := guard.authorize(w, request, false); ok || w.Code != 401 {
		t.Fatalf("expired capability accepted: %d", w.Code)
	}
}
