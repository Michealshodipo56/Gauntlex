package httpserver

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

func TestAccountFlowOwnershipAndSharing(t *testing.T) {
	f := newShellFixture(t)
	verifier, sign := testNeonVerifier(t)
	srv := New(f.store, nil, sandbox.NewLocalRunner(), nil, "http://localhost", verifier.authURL)
	a, b := sign(t, "account-a", ""), sign(t, "account-b", "")
	call := func(method, path, token string, body any, want int) *httptest.ResponseRecorder {
		t.Helper()
		raw, _ := json.Marshal(body)
		r := httptest.NewRequest(method, path, bytes.NewReader(raw))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %s => %d want %d: %s", method, path, w.Code, want, w.Body.String())
		}
		return w
	}
	call("GET", "/api/me/profile", "", nil, 401)
	call("GET", "/api/me/profile", a, nil, 200)
	call("PUT", "/api/me/profile", a, map[string]any{"displayName": "QA One", "username": "qa_one", "publicProfile": true, "showProgress": true}, 200)
	call("PUT", "/api/me/profile", b, map[string]any{"displayName": "QA Two", "username": "qa_one"}, 409)
	call("PUT", "/api/me/profile", b, map[string]any{"username": "email+alias"}, 400)
	call("PUT", "/api/me/preferences", a, map[string]any{"theme": "dark"}, 204)
	pref := call("GET", "/api/me/preferences", a, nil, 200)
	if !strings.Contains(pref.Body.String(), `"theme":"dark"`) {
		t.Fatal("preferences not saved")
	}
	call("PUT", "/api/me/platform-state", a, map[string]any{"state": map[string]any{"qa": true}}, 204)
	if state := call("GET", "/api/me/platform-state", b, nil, 200); strings.Contains(state.Body.String(), `"qa"`) {
		t.Fatal("state not account-scoped")
	}
	noteResponse := call("POST", "/api/notes", a, store.Note{Title: "QA note", Content: "synthetic", Folder: "General"}, 200)
	var note store.Note
	if err := json.Unmarshal(noteResponse.Body.Bytes(), &note); err != nil {
		t.Fatal(err)
	}
	if res := call("GET", "/api/notes", b, nil, 200); strings.Contains(res.Body.String(), note.ID) {
		t.Fatal("other account saw note")
	}
	note.Content = "edited"
	call("POST", "/api/notes", a, note, 200)
	call("POST", "/api/notes", b, note, 404)
	call("DELETE", "/api/notes/"+note.ID, b, nil, 404)
	if res := call("GET", "/api/notes", a, nil, 200); !strings.Contains(res.Body.String(), "edited") {
		t.Fatal("edit did not persist")
	}
	call("GET", "/api/me/export", "", nil, 401)
	call("PUT", "/api/me/learning-paths", a, map[string]string{"path": "full-stack"}, 200)
	call("PUT", "/api/me/learning-paths", a, map[string]string{"path": "shell"}, 200)
	call("POST", "/api/notes", b, store.Note{Title: "Other account's note", Content: "other-learner-only"}, 200)
	exported := call("GET", "/api/me/export", a, nil, 200)
	var data struct {
		Profile          store.Profile                      `json:"profile"`
		Preferences      store.Preferences                  `json:"preferences"`
		LearningPaths    store.LearningPaths                `json:"learningPaths"`
		Progress         *store.ProgressSnapshot            `json:"progress"`
		ProgressByCourse map[string]*store.ProgressSnapshot `json:"progressByCourse"`
		Notes            []store.Note                       `json:"notes"`
	}
	if err := json.Unmarshal(exported.Body.Bytes(), &data); err != nil {
		t.Fatal(err)
	}
	if exported.Header().Get("Cache-Control") != "private, no-store" ||
		data.Profile.Username != "qa_one" || data.Preferences.Theme != "dark" ||
		data.LearningPaths.ActivePath != "shell" ||
		data.ProgressByCourse["shell"] == nil || data.ProgressByCourse["full-stack"] == nil ||
		data.Progress == nil || data.Progress.Current != data.ProgressByCourse["shell"].Current ||
		len(data.Notes) != 1 || data.Notes[0].ID != note.ID || data.Notes[0].Content != "edited" ||
		strings.Contains(exported.Body.String(), "other-learner-only") {
		t.Fatal("export omitted account data or mixed another learner's data")
	}
	if res := call("GET", "/api/me/learning-paths", a, nil, 200); !strings.Contains(res.Body.String(), `"activePath":"shell"`) {
		t.Fatal("export changed active learning path")
	}
	if res := call("GET", "/api/me/export", b, nil, 200); strings.Contains(res.Body.String(), note.ID) || strings.Contains(res.Body.String(), "qa_one") {
		t.Fatal("export returned another learner's profile or notes")
	}
	// Existing workspace execution is a real local process with synthetic code,
	// never a cloud sandbox. The auth middleware still validates local test JWTs.
	res := call("POST", "/api/execute", a, map[string]any{"language": "javascript", "files": map[string]string{"main.js": "console.log(7*6)"}, "runFile": "main.js"}, 200)
	if !strings.Contains(res.Body.String(), `"stdout":"42\n"`) {
		t.Fatalf("unexpected output: %s", res.Body.String())
	}
	call("POST", "/api/execute", a, map[string]any{"language": "javascript", "files": map[string]string{"../escape.js": ""}}, 400)
	shareRes := call("POST", "/api/shares", a, map[string]string{"language": "javascript", "code": "console.log('qa')"}, 201)
	var share store.PlaygroundShare
	if err := json.Unmarshal(shareRes.Body.Bytes(), &share); err != nil {
		t.Fatal(err)
	}
	public := call("GET", "/api/shares/"+share.ID, "", nil, 200)
	if strings.Contains(public.Body.String(), "account-a") || !strings.Contains(public.Body.String(), "console.log('qa')") {
		t.Fatal("share contents unexpected")
	}
	call("GET", "/api/shares/invalid", "", nil, 404)
	create := call("POST", "/api/playground/rooms", a, map[string]any{"files": map[string]string{"main.js": "first"}, "dirs": []string{}}, 201)
	var room struct {
		ID       string `json:"id"`
		Revision int64  `json:"revision"`
	}
	if err := json.Unmarshal(create.Body.Bytes(), &room); err != nil {
		t.Fatal(err)
	}
	path := "/api/playground/rooms/" + room.ID
	call("GET", path, "", nil, 200)
	call("PUT", path, "", map[string]any{"revision": room.Revision, "files": map[string]string{"main.js": "second"}, "dirs": []string{}}, 200)
	call("PUT", path, "", map[string]any{"revision": room.Revision, "files": map[string]string{"main.js": "stale"}, "dirs": []string{}}, 409)
	if got := call("GET", path, "", nil, 200); !strings.Contains(got.Body.String(), "second") {
		t.Fatal("stale write overwrote current room")
	}
	call("DELETE", "/api/notes/"+note.ID, a, nil, 204)
	call("PUT", "/api/notifications/read-all", a, nil, 204)
	if got := call("GET", "/api/notifications", a, nil, 200); !strings.Contains(got.Body.String(), `"unread":0`) {
		t.Fatal("notifications not marked read")
	}
	// Self-service deletion fails safely until identity removal can be
	// coordinated. A cached frontend must not wipe this learner's app data.
	deletionNote := call("POST", "/api/notes", a, store.Note{Title: "Preserve me", Content: "not deleted", Folder: "General"}, 200)
	if res := call("DELETE", "/api/me", a, nil, 503); !strings.Contains(res.Body.String(), "unchanged") {
		t.Fatal("deletion gate did not explain that data is unchanged")
	}
	if res := call("GET", "/api/me/profile", a, nil, 200); !strings.Contains(res.Body.String(), "qa_one") {
		t.Fatal("disabled deletion removed profile")
	}
	if res := call("GET", "/api/notes", a, nil, 200); !strings.Contains(res.Body.String(), "Preserve me") || !strings.Contains(deletionNote.Body.String(), "Preserve me") {
		t.Fatal("disabled deletion removed note")
	}
	call("GET", "/api/shares/"+share.ID, "", nil, 200)
	call("GET", path, "", nil, 200)
	// The internal primitive still cleans account-scoped app rows once an
	// authorized coordinated identity deletion is implemented.
	if err := f.store.DeleteUserData(f.ctx, "account-a"); err != nil {
		t.Fatal(err)
	}
	call("GET", "/api/shares/"+share.ID, "", nil, 404)
	call("GET", path, "", nil, 404)
	// Other user remains accessible after one account is removed.
	call("GET", "/api/me/profile", b, nil, 200)
}
