package httpserver

import (
	"net/http"
	"sync"
	"time"
)

type rateWindow struct {
	started time.Time
	count   int
}
type requestLimiter struct {
	mu      sync.Mutex
	windows map[string]rateWindow
}

func newRequestLimiter() *requestLimiter { return &requestLimiter{windows: map[string]rateWindow{}} }

func (s *Server) limitExpensive(perMinute int) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			userID, ok := userIDFromContext(r.Context())
			if !ok {
				http.Error(w, "missing user", http.StatusUnauthorized)
				return
			}
			key := userID + ":" + r.URL.Path
			now := time.Now()
			s.limiter.mu.Lock()
			window := s.limiter.windows[key]
			if window.started.IsZero() || now.Sub(window.started) >= time.Minute {
				window = rateWindow{started: now}
			}
			if window.count >= perMinute {
				s.limiter.windows[key] = window
				s.limiter.mu.Unlock()
				w.Header().Set("Retry-After", "60")
				http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
				return
			}
			window.count++
			s.limiter.windows[key] = window
			s.limiter.mu.Unlock()
			next.ServeHTTP(w, r)
		})
	}
}
