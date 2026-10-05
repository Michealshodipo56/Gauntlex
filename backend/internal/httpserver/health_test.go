package httpserver

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"
)

func TestHealthSupportsGetAndHead(t *testing.T) {
	server := &Server{router: chi.NewRouter(), limiter: newRequestLimiter()}
	server.routes()

	for _, method := range []string{http.MethodGet, http.MethodHead} {
		recorder := httptest.NewRecorder()
		server.ServeHTTP(recorder, httptest.NewRequest(method, "/health", nil))
		if recorder.Code != http.StatusOK {
			t.Fatalf("%s /health status = %d, want 200", method, recorder.Code)
		}
		if method == http.MethodHead && recorder.Body.Len() != 0 {
			t.Fatalf("HEAD /health returned a response body")
		}
	}
}

func TestReadyFailsClosedWithoutDependencies(t *testing.T) {
	server := &Server{router: chi.NewRouter(), limiter: newRequestLimiter()}
	server.routes()
	recorder := httptest.NewRecorder()
	server.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/ready", nil))
	if recorder.Code != http.StatusServiceUnavailable {
		t.Fatalf("GET /ready status = %d, want 503", recorder.Code)
	}
}
