package httpserver

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"github.com/go-chi/chi/v5"
)

type roomTestAuth struct{}

func (roomTestAuth) Verify(_ context.Context, token string) (string, error) {
	if token == "verified-test-session" {
		return "verified-owner", nil
	}
	return "", errors.New("unverified session")
}

type roomTestStore struct {
	owner   string
	digest  string
	current *store.PlaygroundRoom
}

func (f *roomTestStore) CreatePlaygroundRoom(_ context.Context, owner string, digest []byte, files map[string]string, dirs []string) (*store.PlaygroundRoom, error) {
	f.owner, f.digest = owner, hex.EncodeToString(digest)
	f.current = &store.PlaygroundRoom{Revision: 1, Files: files, Dirs: dirs, ExpiresAt: time.Now().Add(24 * time.Hour)}
	return f.current, nil
}
func (f *roomTestStore) PlaygroundRoom(_ context.Context, digest []byte, after int64) (*store.PlaygroundRoom, error) {
	if hex.EncodeToString(digest) != f.digest || f.current == nil || time.Now().After(f.current.ExpiresAt) {
		return nil, nil
	}
	if after == f.current.Revision {
		return &store.PlaygroundRoom{Revision: f.current.Revision, ExpiresAt: f.current.ExpiresAt}, nil
	}
	return f.current, nil
}
func (f *roomTestStore) UpdatePlaygroundRoom(ctx context.Context, digest []byte, revision int64, files map[string]string, dirs []string) (*store.PlaygroundRoom, bool, error) {
	current, err := f.PlaygroundRoom(ctx, digest, 0)
	if current == nil || err != nil {
		return current, false, err
	}
	if revision != current.Revision {
		return current, true, nil
	}
	f.current = &store.PlaygroundRoom{Revision: revision + 1, Files: files, Dirs: dirs, ExpiresAt: current.ExpiresAt}
	return f.current, false, nil
}

func TestPlaygroundRoomRouteAuthAndConflict(t *testing.T) {
	fake := &roomTestStore{}
	s := &Server{router: chi.NewRouter(), limiter: newRequestLimiter(), auth: roomTestAuth{}, rooms: fake, roomLimit: newRoomLimit()}
	s.routes()
	const root = "/api/playground/rooms"
	const initial = `{"files":{"src/a.js":"export const a = 1;"},"dirs":["src"]}`
	call := func(method, path, body, auth string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		if auth != "" {
			r.Header.Set("Authorization", auth)
		}
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, r)
		return rec
	}
	if w := call("POST", root, initial, ""); w.Code != http.StatusUnauthorized || fake.current != nil {
		t.Fatalf("anonymous create status=%d", w.Code)
	}
	if w := call("POST", root, initial, "Guest test-guest-token"); w.Code != http.StatusUnauthorized || fake.current != nil {
		t.Fatalf("guest create status=%d", w.Code)
	}
	created := call("POST", root, initial, "Bearer verified-test-session")
	var grant struct {
		ID string `json:"id"`
		store.PlaygroundRoom
	}
	if created.Code != http.StatusCreated || json.Unmarshal(created.Body.Bytes(), &grant) != nil || len(grant.ID) != 64 ||
		grant.Revision != 1 || fake.owner != "verified-owner" || fake.digest == grant.ID {
		t.Fatalf("create status=%d body=%s", created.Code, created.Body)
	}
	path := root + "/" + grant.ID
	if w := call("GET", path, "", ""); w.Code != http.StatusOK || w.Header().Get("Cache-Control") != "private, no-store" || !strings.Contains(w.Body.String(), "src/a.js") {
		t.Fatalf("invite GET status=%d body=%s", w.Code, w.Body)
	}
	if w := call("GET", path+"?after=1", "", ""); w.Code != http.StatusNoContent || w.Body.Len() != 0 {
		t.Fatalf("conditional read=%d %s", w.Code, w.Body)
	}
	const first = `{"revision":1,"files":{"src/a.js":"first guest edit"},"dirs":["src"]}`
	if w := call("PUT", path, first, ""); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"revision":2`) {
		t.Fatalf("guest edit=%d %s", w.Code, w.Body)
	}
	const stale = `{"revision":1,"files":{"src/a.js":"stale attempted write"},"dirs":["src"]}`
	if w := call("PUT", path, stale, ""); w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "first guest edit") || strings.Contains(w.Body.String(), "stale attempted") {
		t.Fatalf("conflict=%d %s", w.Code, w.Body)
	}
	if w := call("GET", root+"/"+strings.Repeat("a", 64), "", "Bearer verified-test-session"); w.Code != 404 {
		t.Fatalf("guessed token unexpectedly authorized: %d", w.Code)
	}
	if w := call("GET", root, "", ""); w.Code == 200 {
		t.Fatal("public room listing enabled")
	}
	fake.current.ExpiresAt = time.Now().Add(-time.Second)
	if w := call("PUT", path, `{"revision":2,"files":{},"dirs":[]}`, ""); w.Code != 404 {
		t.Fatalf("expired invite unexpectedly writable: %d", w.Code)
	}
}

func TestPlaygroundRoomWorkspaceValidation(t *testing.T) {
	for _, entry := range []string{
		`{"revision":1,"files":{"../a":"x"},"dirs":[]}`,
		`{"revision":1,"files":{"code":"x","code/a.js":"x"},"dirs":[]}`,
		`{"revision":1,"files":{"code":"x"},"dirs":["code"]}`,
		`{"revision":1,"files":{"code.js":"\u0000"},"dirs":[]}`,
		`{"revision":0,"files":{},"dirs":[]}`,
		`{"revision":1,"files":null,"dirs":[]}`,
		`{"revision":1,"files":{},"dirs":[],"owner":"unknown"}`,
		`{"revision":1,"files":{},"dirs":[]} {}`,
	} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("PUT", "/", strings.NewReader(entry))
		if _, ok := decodeRoomWorkspace(w, r, true); ok || w.Code != http.StatusBadRequest {
			t.Fatalf("invalid workspace accepted: %s", entry)
		}
	}
}
