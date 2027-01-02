package httpserver

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestExpensiveRateLimitSharedAcrossTaskRoutes(t *testing.T) {
	s := &Server{limiter: newRequestLimiter()}
	now := time.Now()
	s.limiter.now = func() time.Time { return now }
	h := s.limitExpensive("course-check", 2)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusOK) }))
	check := func(user, url string, want int) {
		t.Helper()
		r := httptest.NewRequest(http.MethodPost, url, nil)
		r = r.WithContext(context.WithValue(r.Context(), userIDContextKey, user))
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %s: got %d want %d", user, url, w.Code, want)
		}
	}
	check("a", "/api/courses/python/units/one/check", 200)
	check("a", "/api/courses/shell/units/two/check", 200)
	check("a", "/api/courses/typescript/units/three/complete", 429)
	check("b", "/api/courses/typescript/units/three/complete", 200)
	now = now.Add(time.Minute)
	check("a", "/api/courses/typescript/units/three/complete", 200)
}

func TestExpensiveRateLimitSweepsAndCapsMemory(t *testing.T) {
	l := newRequestLimiter()
	now := time.Now()
	l.now = func() time.Time { return now }
	for i := 0; i < maxExpensiveRateWindows; i++ {
		if !l.allow(fmt.Sprint(i), "guide", 2) {
			t.Fatal("unexpected rejection")
		}
	}
	if l.allow("overflow", "guide", 2) {
		t.Fatal("new bucket accepted past cap")
	}
	if !l.allow("0", "guide", 2) {
		t.Fatal("existing bucket denied before its limit")
	}
	now = now.Add(time.Minute)
	if !l.allow("new", "guide", 2) || len(l.windows) != 1 {
		t.Fatalf("expired windows not reclaimed: %d", len(l.windows))
	}
}
