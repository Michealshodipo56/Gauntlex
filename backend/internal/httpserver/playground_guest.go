package httpserver

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net"
	"net/http"
	"net/netip"
	"os"
	"strings"
	"sync"
	"time"
)

const (
	guestTokenLifetime    = 30 * time.Minute
	guestWindow           = 10 * time.Minute
	guestTokenLimit       = 512
	guestMintPerNetwork   = 16
	guestOpenPerNetwork   = 8
	guestActionsPerSecond = 55
)

type playgroundGuestTerminalClient interface {
	GuestPlaygroundTerminal(context.Context, any) (int, json.RawMessage, error)
}

type guestTerminalGrant struct {
	expires time.Time
	second  int64
	actions int
}

type playgroundGuestGuard struct {
	mu                 sync.Mutex
	grants             map[[32]byte]*guestTerminalGrant
	mints, opens       map[string]int
	window             time.Time
	now                func() time.Time
	trustLoopbackProxy bool
	work               chan struct{}
}

func newPlaygroundGuestGuard() *playgroundGuestGuard {
	return &playgroundGuestGuard{
		grants: make(map[[32]byte]*guestTerminalGrant), mints: make(map[string]int), opens: make(map[string]int),
		work: make(chan struct{}, 8), now: time.Now, trustLoopbackProxy: os.Getenv("GAUNTLEX_GUEST_TRUST_LOOPBACK_PROXY") == "1",
	}
}

func (g *playgroundGuestGuard) sweep(now time.Time) {
	if g.window.IsZero() || now.Sub(g.window) >= guestWindow {
		g.window = now
		clear(g.mints)
		clear(g.opens)
	}
	for key, grant := range g.grants {
		if !now.Before(grant.expires) {
			delete(g.grants, key)
		}
	}
}

func (g *playgroundGuestGuard) network(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	addr, err := netip.ParseAddr(host)
	if err != nil {
		return "unknown"
	}
	// Opt-in only for a loopback reverse proxy that unconditionally replaces
	// this dedicated header. Do not trust forwarded headers from direct clients.
	if g.trustLoopbackProxy && addr.Unmap().IsLoopback() {
		forwarded, err := netip.ParseAddr(r.Header.Get("X-Gauntlex-Client-IP"))
		if err == nil {
			addr = forwarded
		}
	}
	addr = addr.Unmap().WithZone("")
	if addr.Is6() {
		return netip.PrefixFrom(addr, 64).Masked().String()
	}
	return addr.String()
}

func guestRateLimited(w http.ResponseWriter, seconds string) {
	w.Header().Set("Retry-After", seconds)
	http.Error(w, "Guest terminal limit reached. Try again later or sign in.", http.StatusTooManyRequests)
}

func (g *playgroundGuestGuard) issue(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	// Cross-site form submissions cannot mint guest grants.
	if !strings.EqualFold(strings.TrimSpace(strings.SplitN(r.Header.Get("Content-Type"), ";", 2)[0]), "application/json") {
		http.Error(w, "Send a JSON request.", http.StatusUnsupportedMediaType)
		return
	}
	network := g.network(r)
	g.mu.Lock()
	defer g.mu.Unlock()
	now := g.now()
	g.sweep(now)
	if len(g.grants) >= guestTokenLimit || g.mints[network] >= guestMintPerNetwork || (g.mints[network] == 0 && len(g.mints) >= guestTokenLimit*2) {
		guestRateLimited(w, "600")
		return
	}
	var token [32]byte
	if _, err := rand.Read(token[:]); err != nil {
		http.Error(w, "Guest access is temporarily unavailable.", http.StatusServiceUnavailable)
		return
	}
	raw := base64.RawURLEncoding.EncodeToString(token[:])
	key := sha256.Sum256([]byte(raw))
	expires := now.Add(guestTokenLifetime)
	g.grants[key] = &guestTerminalGrant{expires: expires}
	g.mints[network]++
	writeJSON(w, http.StatusCreated, struct {
		Token     string `json:"token"`
		ExpiresAt int64  `json:"expiresAt"`
	}{raw, expires.UnixMilli()})
}

func (g *playgroundGuestGuard) authorize(w http.ResponseWriter, r *http.Request, creates bool) (string, bool) {
	w.Header().Set("Cache-Control", "no-store")
	raw, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	decoded, err := base64.RawURLEncoding.Strict().DecodeString(raw)
	if !ok || len(raw) != 43 || err != nil || len(decoded) != 32 {
		http.Error(w, "Guest terminal access has expired. Start again.", http.StatusUnauthorized)
		return "", false
	}
	network := g.network(r)
	g.mu.Lock()
	defer g.mu.Unlock()
	now := g.now()
	g.sweep(now)
	grant := g.grants[sha256.Sum256([]byte(raw))]
	if grant == nil {
		http.Error(w, "Guest terminal access has expired. Start again.", http.StatusUnauthorized)
		return "", false
	}
	if grant.second != now.Unix() {
		grant.second, grant.actions = now.Unix(), 0
	}
	if grant.actions >= guestActionsPerSecond {
		guestRateLimited(w, "1")
		return "", false
	}
	grant.actions++
	if creates {
		if g.opens[network] >= guestOpenPerNetwork || (g.opens[network] == 0 && len(g.opens) >= guestTokenLimit*2) {
			guestRateLimited(w, "600")
			return "", false
		}
		g.opens[network]++
	}
	return raw, true
}

func (s *Server) registerPlaygroundGuestRoutes() {
	guard := newPlaygroundGuestGuard()
	s.router.Post("/api/playground/guest", func(w http.ResponseWriter, r *http.Request) {
		if _, ok := s.runner.(playgroundGuestTerminalClient); !ok {
			w.Header().Set("Cache-Control", "no-store")
			http.Error(w, "The playground requires the isolated execution worker.", http.StatusServiceUnavailable)
			return
		}
		guard.issue(w, r)
	})
	terminal := func(w http.ResponseWriter, r *http.Request) {
		worker, ok := s.runner.(playgroundGuestTerminalClient)
		if !ok {
			http.Error(w, "The playground requires the isolated execution worker.", http.StatusServiceUnavailable)
			return
		}
		owner, ok := guard.authorize(w, r, r.URL.Path == "/api/playground/guest/terminal")
		if ok {
			select {
			case guard.work <- struct{}{}:
				defer func() { <-guard.work }()
			default:
				guestRateLimited(w, "1")
				return
			}
			forwardPlaygroundTerminal(w, r, owner, "gauntlex-playground-guest:", worker.GuestPlaygroundTerminal)
		}
	}
	s.router.Post("/api/playground/guest/terminal", terminal)
	for _, method := range []string{http.MethodGet, http.MethodPost, http.MethodPut, http.MethodDelete} {
		s.router.MethodFunc(method, "/api/playground/guest/terminal/{terminalID}", terminal)
	}
}
