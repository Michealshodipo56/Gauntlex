package httpserver

import (
	"net/http"
	"sync"
	"time"
)

const maxExpensiveRateWindows = 16384

type rateWindow struct {
	started time.Time
	count   int
}
type rateBucket struct {
	userID string
	name   string
}
type requestLimiter struct {
	mu        sync.Mutex
	windows   map[rateBucket]rateWindow
	lastSweep time.Time
	now       func() time.Time
}

func newRequestLimiter() *requestLimiter {
	return &requestLimiter{windows: map[rateBucket]rateWindow{}, now: time.Now}
}

// allow bounds memory and rate-limits a class of work, not individual URLs.
// Dynamic task IDs and legacy route aliases must not create independent quotas.
func (l *requestLimiter) allow(userID, name string, perMinute int) bool {
	now := l.now()
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.lastSweep.IsZero() || now.Sub(l.lastSweep) >= time.Minute {
		for key, window := range l.windows {
			if now.Sub(window.started) >= time.Minute {
				delete(l.windows, key)
			}
		}
		l.lastSweep = now
	}
	key := rateBucket{userID: userID, name: name}
	window, known := l.windows[key]
	if !known && len(l.windows) >= maxExpensiveRateWindows {
		return false
	}
	if window.started.IsZero() || now.Sub(window.started) >= time.Minute {
		window = rateWindow{started: now}
	}
	if window.count >= perMinute {
		return false
	}
	window.count++
	l.windows[key] = window
	return true
}

func (s *Server) limitExpensive(bucket string, perMinute int) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			userID, ok := userIDFromContext(r.Context())
			if !ok {
				http.Error(w, "missing user", http.StatusUnauthorized)
				return
			}
			if !s.limiter.allow(userID, bucket, perMinute) {
				w.Header().Set("Retry-After", "60")
				http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
