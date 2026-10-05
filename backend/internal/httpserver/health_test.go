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

func TestSecurityHeadersAndProductionCORS(t *testing.T) {
	server := New(nil, nil, nil, nil, "https://app.example.com")

	health := httptest.NewRecorder()
	server.ServeHTTP(health, httptest.NewRequest(http.MethodGet, "/health", nil))
	if health.Header().Get("X-Content-Type-Options") != "nosniff" || health.Header().Get("X-Frame-Options") != "DENY" {
		t.Fatalf("security headers missing: %#v", health.Header())
	}

	allowed := httptest.NewRequest(http.MethodOptions, "/api/me/progress", nil)
	allowed.Header.Set("Origin", "https://app.example.com")
	allowed.Header.Set("Access-Control-Request-Method", http.MethodGet)
	allowedResponse := httptest.NewRecorder()
	server.ServeHTTP(allowedResponse, allowed)
	if allowedResponse.Header().Get("Access-Control-Allow-Origin") != "https://app.example.com" {
		t.Fatalf("configured origin was not allowed: %#v", allowedResponse.Header())
	}

	untrusted := httptest.NewRequest(http.MethodOptions, "/api/me/progress", nil)
	untrusted.Header.Set("Origin", "https://untrusted-preview.vercel.app")
	untrusted.Header.Set("Access-Control-Request-Method", http.MethodGet)
	untrustedResponse := httptest.NewRecorder()
	server.ServeHTTP(untrustedResponse, untrusted)
	if untrustedResponse.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("unconfigured Vercel preview origin was allowed")
	}
}
