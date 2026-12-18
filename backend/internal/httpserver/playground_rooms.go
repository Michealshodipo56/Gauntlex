package httpserver

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"github.com/go-chi/chi/v5"
)

type playgroundRoomStorage interface {
	CreatePlaygroundRoom(context.Context, string, []byte, map[string]string, []string) (*store.PlaygroundRoom, error)
	PlaygroundRoom(context.Context, []byte, int64) (*store.PlaygroundRoom, error)
	UpdatePlaygroundRoom(context.Context, []byte, int64, map[string]string, []string) (*store.PlaygroundRoom, bool, error)
}

const (
	playgroundRoomTokenSize = 32
	playgroundRoomFileMax   = 100_000
	playgroundRoomTotalMax  = 200_000
	playgroundRoomCount     = 64
	playgroundRoomDirs      = 100
	publicRoomConcurrency   = 48
	maxSafeRoomRevision     = 1<<53 - 1
)

var roomPathSegment = regexp.MustCompile(`^[A-Za-z0-9_. @+-]+$`)

func roomDigest(id string) ([]byte, bool) {
	if len(id) != playgroundRoomTokenSize*2 {
		return nil, false
	}
	decoded, err := hex.DecodeString(id)
	if err != nil || hex.EncodeToString(decoded) != id {
		return nil, false
	}
	digest := sha256.Sum256(decoded)
	return digest[:], true
}

type roomLimit struct {
	mu     sync.Mutex
	since  time.Time
	keys   map[string]int
	active chan struct{}
}

func newRoomLimit() *roomLimit {
	return &roomLimit{keys: make(map[string]int), active: make(chan struct{}, publicRoomConcurrency)}
}

func (l *roomLimit) allow(key string, max int) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	current := time.Now()
	if current.Sub(l.since) >= 10*time.Second {
		clear(l.keys)
		l.since = current
	}
	n, present := l.keys[key]
	if n >= max || (!present && len(l.keys) >= 4096) {
		return false
	}
	l.keys[key] = n + 1
	return true
}

// Each key is a verified user for creation or a token digest for edits/reads.
// The latter do not trust any proxy/forwarded address or optional login.
func (s *Server) limitRoomRequests(w http.ResponseWriter, key string, maximum int) bool {
	if !s.roomLimit.allow(key, maximum) {
		w.Header().Set("Retry-After", "10")
		http.Error(w, "Too many room requests. Try again shortly.", http.StatusTooManyRequests)
		return false
	}
	return true
}

type playgroundRoomInput struct {
	Revision int64             `json:"revision"`
	Files    map[string]string `json:"files"`
	Dirs     []string          `json:"dirs"`
}

func validRoomPath(path string) bool {
	if len(path) == 0 || len(path) > 120 {
		return false
	}
	parts := strings.Split(path, "/")
	if len(parts) > 12 {
		return false
	}
	for _, part := range parts {
		if part == "." || part == ".." || part == "__proto__" || strings.TrimSpace(part) != part || !roomPathSegment.MatchString(part) {
			return false
		}
	}
	return true
}

func decodeRoomWorkspace(w http.ResponseWriter, r *http.Request, updating bool) (*playgroundRoomInput, bool) {
	var input playgroundRoomInput
	// A slow upload must not hold a room's limited request slots indefinitely.
	controller := http.NewResponseController(w)
	if err := controller.SetReadDeadline(time.Now().Add(6 * time.Second)); err == nil {
		defer controller.SetReadDeadline(time.Time{})
	}
	// Keep enough room for JSON-escaped control characters even at 200KB.
	r.Body = http.MaxBytesReader(w, r.Body, 1_300_000)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if decoder.Decode(&input) != nil || decoder.Decode(new(any)) != io.EOF || input.Files == nil ||
		len(input.Files) > playgroundRoomCount || len(input.Dirs) > playgroundRoomDirs ||
		(updating && (input.Revision < 1 || input.Revision > maxSafeRoomRevision)) || (!updating && input.Revision != 0) {
		http.Error(w, "Invalid room workspace or revision.", http.StatusBadRequest)
		return nil, false
	}
	folders := make(map[string]struct{})
	explicit := make(map[string]struct{})
	addParents := func(path string) bool {
		for path != "" {
			if _, fileExists := input.Files[path]; fileExists {
				return false
			}
			folders[path] = struct{}{}
			index := strings.LastIndexByte(path, '/')
			if index < 0 {
				break
			}
			path = path[:index]
		}
		return len(folders) <= playgroundRoomDirs
	}
	for _, path := range input.Dirs {
		if !validRoomPath(path) || !addParents(path) {
			http.Error(w, "Invalid or conflicting room folder.", http.StatusBadRequest)
			return nil, false
		}
		explicit[path] = struct{}{}
	}
	total := 0
	for path, data := range input.Files {
		if !validRoomPath(path) || len(data) > playgroundRoomFileMax || strings.ContainsRune(data, '\x00') {
			http.Error(w, "Invalid room file or file exceeds 100 KB.", http.StatusBadRequest)
			return nil, false
		}
		total += len(data)
		if total > playgroundRoomTotalMax {
			http.Error(w, "Room files exceed 200 KB in total.", http.StatusBadRequest)
			return nil, false
		}
		if dir := strings.LastIndexByte(path, '/'); dir >= 0 && !addParents(path[:dir]) {
			http.Error(w, "Invalid or conflicting room folder.", http.StatusBadRequest)
			return nil, false
		}
	}
	input.Dirs = make([]string, 0, len(explicit))
	for path := range explicit {
		input.Dirs = append(input.Dirs, path)
	}
	sort.Strings(input.Dirs)
	return &input, true
}

func roomResponse(w http.ResponseWriter, status int, id string, room *store.PlaygroundRoom) {
	writeJSON(w, status, struct {
		ID string `json:"id"`
		*store.PlaygroundRoom
	}{id, room})
}

func (s *Server) handleCreatePlaygroundRoom(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	owner, ok := requestUserID(w, r)
	if !ok || !s.limitRoomRequests(w, "create:"+owner, 4) {
		return
	}
	input, ok := decodeRoomWorkspace(w, r, false)
	if !ok {
		return
	}
	var token [playgroundRoomTokenSize]byte
	if _, err := rand.Read(token[:]); err != nil {
		http.Error(w, "Could not create a room.", http.StatusServiceUnavailable)
		return
	}
	digest := sha256.Sum256(token[:])
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	room, err := s.rooms.CreatePlaygroundRoom(ctx, owner, digest[:], input.Files, input.Dirs)
	if errors.Is(err, store.ErrPlaygroundRoomQuota) {
		http.Error(w, "You already have four active rooms. Try again after one expires.", http.StatusTooManyRequests)
		return
	}
	if err != nil {
		http.Error(w, "Could not create a room. Try again shortly.", http.StatusServiceUnavailable)
		return
	}
	roomResponse(w, http.StatusCreated, hex.EncodeToString(token[:]), room)
}

func (s *Server) handlePlaygroundRoom(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("Referrer-Policy", "no-referrer")
	id := chi.URLParam(r, "roomID")
	digest, ok := roomDigest(id)
	if !ok {
		http.Error(w, "Room not found or expired.", http.StatusNotFound)
		return
	}
	updating := r.Method == http.MethodPut
	maximum := 100
	if updating {
		maximum = 20
	}
	if !s.limitRoomRequests(w, r.Method+":"+hex.EncodeToString(digest), maximum) {
		return
	}
	select {
	case s.roomLimit.active <- struct{}{}:
		defer func() { <-s.roomLimit.active }()
	default:
		w.Header().Set("Retry-After", "2")
		http.Error(w, "Rooms are temporarily busy. Try again shortly.", http.StatusTooManyRequests)
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	var room *store.PlaygroundRoom
	var conflict bool
	var err error
	var after int64
	if updating {
		input, ok := decodeRoomWorkspace(w, r, true)
		if !ok {
			return
		}
		room, conflict, err = s.rooms.UpdatePlaygroundRoom(ctx, digest, input.Revision, input.Files, input.Dirs)
	} else {
		if from := r.URL.Query().Get("after"); from != "" {
			after, err = strconv.ParseInt(from, 10, 54)
			if err != nil || after < 1 {
				http.Error(w, "Invalid room revision.", http.StatusBadRequest)
				return
			}
		}
		room, err = s.rooms.PlaygroundRoom(ctx, digest, after)
	}
	if err != nil {
		http.Error(w, "Room is temporarily unavailable. Try again shortly.", http.StatusServiceUnavailable)
		return
	}
	if room == nil {
		http.Error(w, "Room not found or expired.", http.StatusNotFound)
		return
	}
	if !updating && room.Revision == after {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	status := http.StatusOK
	if conflict {
		status = http.StatusConflict
	}
	roomResponse(w, status, id, room)
}
