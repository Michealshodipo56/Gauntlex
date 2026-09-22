package httpserver

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"github.com/go-chi/chi/v5"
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
	if json.NewDecoder(r.Body).Decode(&p) != nil {
		http.Error(w, "invalid profile", 400)
		return
	}
	p.UserID = id
	if err := s.store.SaveProfile(r.Context(), p); err != nil {
		http.Error(w, "failed to save profile", 500)
		return
	}
	writeJSON(w, 200, p)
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
	if json.NewDecoder(r.Body).Decode(&n) != nil || n.Title == "" {
		http.Error(w, "title is required", 400)
		return
	}
	saved, err := s.store.SaveNote(r.Context(), id, n)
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
