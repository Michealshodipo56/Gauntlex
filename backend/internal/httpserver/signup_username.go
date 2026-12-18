package httpserver

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Allow only a bounded number of lookups. RemoteAddr is used rather than
// trusting client-controlled forwarding headers. Behind a proxy this also
// imposes a shared limit for that proxy.
func limitSignupUsername(next http.Handler) http.Handler {
	var mu sync.Mutex
	windows := map[string]int{}
	started := time.Now()
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			host = r.RemoteAddr
		}
		mu.Lock()
		if time.Since(started) >= time.Minute {
			clear(windows)
			started = time.Now()
		}
		count, known := windows[host]
		allowed := count < 120 && (known || len(windows) < 4096)
		if allowed {
			windows[host] = count + 1
		}
		mu.Unlock()
		if !allowed {
			w.Header().Set("Retry-After", "60")
			http.Error(w, "Too many username checks. Please try again shortly.", http.StatusTooManyRequests)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func signupUsernameHandler(lookup func(context.Context, string) (bool, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		var input struct {
			Username string `json:"username"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 512)).Decode(&input); err != nil {
			http.Error(w, "Invalid username.", http.StatusBadRequest)
			return
		}
		username := strings.ToLower(strings.TrimSpace(input.Username))
		if !learningUsername.MatchString(username) {
			http.Error(w, "Use 3–30 letters, numbers, or underscores.", http.StatusBadRequest)
			return
		}
		available, err := lookup(r.Context(), username)
		if err != nil {
			http.Error(w, "Couldn't check username availability. Please retry.", http.StatusServiceUnavailable)
			return
		}
		writeJSON(w, http.StatusOK, struct {
			Available bool `json:"available"`
		}{available})
	}
}
