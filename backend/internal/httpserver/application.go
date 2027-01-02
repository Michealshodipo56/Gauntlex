package httpserver

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

func requestUserID(w http.ResponseWriter, r *http.Request) (string, bool) {
	id, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
	}
	return id, ok
}

func (s *Server) handleProfile(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	p, err := s.store.Profile(r.Context(), id)
	if err != nil {
		http.Error(w, "failed to load profile", 500)
		return
	}
	writeJSON(w, 200, p)
}
func (s *Server) handleSaveProfile(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	var p store.Profile
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4_000_000)).Decode(&p) != nil {
		http.Error(w, "invalid profile", 400)
		return
	}
	p.UserID = id
	p.Username = strings.ToLower(strings.TrimSpace(p.Username))
	if p.Username != "" && !learningUsername.MatchString(p.Username) {
		http.Error(w, "Use 3–30 letters, numbers, or underscores.", http.StatusBadRequest)
		return
	}
	if err := s.store.SaveProfile(r.Context(), p); err != nil {
		var duplicate *pgconn.PgError
		if errors.Is(err, store.ErrUsernameTaken) || (errors.As(err, &duplicate) && duplicate.Code == "23505" && duplicate.ConstraintName == "profiles_username_key") {
			http.Error(w, "That username is already taken. Please choose another.", http.StatusConflict)
			return
		}
		http.Error(w, "failed to save profile", 500)
		return
	}
	writeJSON(w, 200, p)
}

func (s *Server) handleDeleteMe(w http.ResponseWriter, r *http.Request) {
	if _, ok := requestUserID(w, r); !ok {
		return
	}
	// Managed Auth currently rejects self-deletion. Never erase application
	// data and leave a live sign-in identity. This server-side guard also
	// protects learners using a cached older frontend.
	w.Header().Set("Cache-Control", "private, no-store")
	http.Error(w, "Self-service account deletion is temporarily unavailable. Your account and data are unchanged. Contact the Gauntlex administrator for complete removal.", http.StatusServiceUnavailable)
}

func (s *Server) handleResetProgress(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	if err := s.store.ResetUserProgress(r.Context(), id); err != nil {
		http.Error(w, "failed to reset progress", http.StatusInternalServerError)
		return
	}
	// Return the active course snapshot, rather than misreporting Core progress
	// to a learner who restarted while studying a focused course.
	s.handleProgress(w, r)
}

func (s *Server) handlePreferences(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	p, err := s.store.UserPreferences(r.Context(), id)
	if err != nil {
		http.Error(w, "failed to load preferences", 500)
		return
	}
	writeJSON(w, 200, p)
}
func (s *Server) handleSavePreferences(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	var p store.Preferences
	if json.NewDecoder(r.Body).Decode(&p) != nil {
		http.Error(w, "invalid preferences", 400)
		return
	}
	if p.Theme != "light" && p.Theme != "dark" && p.Theme != "system" {
		http.Error(w, "invalid theme", 400)
		return
	}
	if err := s.store.SaveUserPreferences(r.Context(), id, p); err != nil {
		http.Error(w, "failed to save preferences", 500)
		return
	}
	w.WriteHeader(204)
}

func (s *Server) handleNotes(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	items, err := s.store.Notes(r.Context(), id)
	if err != nil {
		http.Error(w, "failed to load notes", 500)
		return
	}
	writeJSON(w, 200, map[string]any{"notes": items})
}
func (s *Server) handleSaveNote(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	var n store.Note
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1_000_000)).Decode(&n) != nil || strings.TrimSpace(n.Title) == "" || len(n.Title) > 500 || len(n.Content) > 250_000 {
		http.Error(w, "title is required", 400)
		return
	}
	saved, err := s.store.SaveNote(r.Context(), id, n)
	if errors.Is(err, store.ErrNoteNotFound) {
		http.Error(w, "note not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "failed to save note", 500)
		return
	}
	writeJSON(w, 200, saved)
}
func (s *Server) handleDeleteNote(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	if err := s.store.DeleteNote(r.Context(), id, chi.URLParam(r, "noteID")); err != nil {
		http.Error(w, "note not found", 404)
		return
	}
	w.WriteHeader(204)
}

func (s *Server) handleNotifications(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	offset, _ := strconv.Atoi(r.URL.Query().Get("offset"))
	items, unread, err := s.store.Notifications(r.Context(), id, limit, offset)
	if err != nil {
		http.Error(w, "failed to load notifications", 500)
		return
	}
	writeJSON(w, 200, map[string]any{"notifications": items, "unread": unread})
}
func (s *Server) handleReadNotification(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	if err := s.store.MarkNotificationRead(r.Context(), id, chi.URLParam(r, "notificationID")); err != nil {
		http.Error(w, "failed to update notification", 500)
		return
	}
	w.WriteHeader(204)
}
func (s *Server) handleReadAllNotifications(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	if err := s.store.MarkAllNotificationsRead(r.Context(), id); err != nil {
		http.Error(w, "failed to update notifications", 500)
		return
	}
	w.WriteHeader(204)
}

func (s *Server) handleLeaderboard(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	items, rank, err := s.store.Leaderboard(r.Context(), id)
	if err != nil {
		http.Error(w, "failed to load leaderboard", 500)
		return
	}
	writeJSON(w, 200, map[string]any{"learners": items, "rank": rank})
}

func (s *Server) handleSpecialEvent(w http.ResponseWriter, r *http.Request) {
	event, err := s.store.ActiveSpecialEvent(r.Context())
	if err != nil {
		http.Error(w, "failed to load special event", 500)
		return
	}
	writeJSON(w, 200, map[string]any{"event": event})
}

type executeRequest struct {
	Language sandbox.Language  `json:"language"`
	Files    map[string]string `json:"files"`
	Stdin    string            `json:"stdin"`
	Args     []string          `json:"args"`
	RunFile  string            `json:"runFile"`
}

func (s *Server) handleExecute(w http.ResponseWriter, r *http.Request) {
	userID, ok := requestUserID(w, r)
	if !ok {
		return
	}
	var input executeRequest
	r.Body = http.MaxBytesReader(w, r.Body, 500000)
	if json.NewDecoder(r.Body).Decode(&input) != nil || len(input.Files) == 0 {
		http.Error(w, "language and files are required", 400)
		return
	}
	total := 0
	for name, content := range input.Files {
		if name == "" || len(name) > 120 || len(content) > 100000 {
			http.Error(w, "invalid source file", 400)
			return
		}
		total += len(content)
	}
	if total > 200000 {
		http.Error(w, "source is too large", 400)
		return
	}
	if len(input.Stdin) > 100000 || len(input.Args) > 32 {
		http.Error(w, "program input is too large", http.StatusBadRequest)
		return
	}
	for _, arg := range input.Args {
		if len(arg) > 4000 {
			http.Error(w, "argument is too large", http.StatusBadRequest)
			return
		}
	}
	if input.Language == sandbox.LanguageShellCourse {
		http.Error(w, "the Shell course runs only through its task workspace", http.StatusBadRequest)
		return
	}
	if input.RunFile != "" {
		if _, ok := input.Files[input.RunFile]; !ok {
			http.Error(w, "run file must be a submitted file", http.StatusBadRequest)
			return
		}
	}
	ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
	defer cancel()
	request := sandbox.SubmitRequest{Language: input.Language, Mode: "run", Files: input.Files, Stdin: input.Stdin, Args: input.Args, RunFile: input.RunFile}
	if err := sandbox.ValidateRequest(request); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if s.runner == nil {
		http.Error(w, "secure execution service is unavailable", http.StatusServiceUnavailable)
		return
	}
	result, err := s.runner.Run(ctx, request)
	if err != nil {
		http.Error(w, "execution service unavailable", 502)
		return
	}
	encoded, _ := json.Marshal(input.Files)
	if err := s.store.RecordExecution(r.Context(), userID, string(input.Language), encoded, result.Stdout, result.Stderr, result.ExitCode, result.TimedOut, result.DurationMS); err != nil {
		http.Error(w, "failed to record execution", 500)
		return
	}
	writeJSON(w, 200, result)
}

func (s *Server) handleCreateShare(w http.ResponseWriter, r *http.Request) {
	userID, ok := requestUserID(w, r)
	if !ok {
		return
	}
	var input struct {
		Language string `json:"language"`
		Code     string `json:"code"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 700_000)).Decode(&input) != nil || input.Language == "" || len(input.Language) > 40 || input.Code == "" || len(input.Code) > 100000 {
		http.Error(w, "valid language and code are required", 400)
		return
	}
	share, err := s.store.CreatePlaygroundShare(r.Context(), userID, input.Language, input.Code)
	if err != nil {
		http.Error(w, "failed to create share", 500)
		return
	}
	writeJSON(w, 201, share)
}

var shareIDPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

func (s *Server) handleGetShare(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	id := chi.URLParam(r, "shareID")
	if !shareIDPattern.MatchString(id) {
		http.Error(w, "share not found or expired", http.StatusNotFound)
		return
	}
	share, err := s.store.PlaygroundShare(r.Context(), id)
	if err != nil {
		http.Error(w, "failed to load share", 500)
		return
	}
	if share == nil {
		http.Error(w, "share not found or expired", 404)
		return
	}
	writeJSON(w, 200, share)
}
