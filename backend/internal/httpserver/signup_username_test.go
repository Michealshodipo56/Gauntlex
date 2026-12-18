package httpserver

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSignupUsernameReturnsOnlyAvailability(t *testing.T) {
	for _, check := range []struct {
		name   string
		body   string
		taken  bool
		badDB  bool
		status int
	}{
		{"available", `{"username":" Ada_23 "}`, false, false, 200},
		{"taken", `{"username":"Ada_23"}`, true, false, 200},
		{"invalid", `{"username":"a b"}`, false, false, 400},
		{"unavailable", `{"username":"Ada_23"}`, false, true, 503},
	} {
		t.Run(check.name, func(t *testing.T) {
			calls := 0
			handler := signupUsernameHandler(func(_ context.Context, got string) (bool, error) {
				calls++
				if got != "ada_23" {
					t.Fatalf("name not normalized: %q", got)
				}
				if check.badDB {
					return false, errors.New("database detail must not appear")
				}
				return !check.taken, nil
			})
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, httptest.NewRequest("POST", "/api/signup/username-availability", strings.NewReader(check.body)))
			if response.Code != check.status || response.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("status %d: %s", response.Code, response.Body.String())
			}
			if check.status == 400 && calls != 0 {
				t.Fatal("invalid input reached the database")
			}
			if check.status == 200 {
				want := `{"available":true}`
				if check.taken {
					want = `{"available":false}`
				}
				if strings.TrimSpace(response.Body.String()) != want {
					t.Fatal(response.Body.String())
				}
			}
			if strings.Contains(response.Body.String(), "database detail") {
				t.Fatal("database error leaked")
			}
		})
	}
}

func TestSignupUsernameChecksAreLimited(t *testing.T) {
	handler := limitSignupUsername(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(204) }))
	for i := 0; i < 121; i++ {
		response := httptest.NewRecorder()
		req := httptest.NewRequest("POST", "/api/signup/username-availability", nil)
		req.RemoteAddr = "127.0.0.1:1234"
		handler.ServeHTTP(response, req)
		if i < 120 && response.Code != 204 {
			t.Fatalf("check %d unexpectedly blocked", i)
		}
		if i == 120 && (response.Code != 429 || response.Header().Get("Retry-After") == "") {
			t.Fatal("limit not enforced")
		}
	}
}
