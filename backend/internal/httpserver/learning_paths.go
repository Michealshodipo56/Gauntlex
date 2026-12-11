package httpserver

import (
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"github.com/jackc/pgx/v5/pgconn"
)

var learningUsername = regexp.MustCompile(`^[a-zA-Z0-9_]{3,30}$`)

func (s *Server) handleLearningPaths(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	state, err := s.store.LearningPaths(r.Context(), id)
	if err != nil {
		http.Error(w, "Could not load your learning paths.", 500)
		return
	}
	writeJSON(w, 200, state)
}

func (s *Server) handleSelectLearningPath(w http.ResponseWriter, r *http.Request) {
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	var input struct {
		Path      string `json:"path"`
		FirstName string `json:"firstName"`
		LastName  string `json:"lastName"`
		Username  string `json:"username"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&input) != nil || !store.ValidLearningPath(input.Path) {
		http.Error(w, "Choose a valid learning path.", 400)
		return
	}
	if input.Path == "typescript" && !typeScriptCourseOpen {
		http.Error(w, "TypeScript is temporarily closed while its task checks are completed.", http.StatusLocked)
		return
	}
	input.FirstName = strings.TrimSpace(input.FirstName)
	input.LastName = strings.TrimSpace(input.LastName)
	input.Username = strings.ToLower(strings.TrimSpace(input.Username))
	hasProfile := input.FirstName != "" || input.LastName != "" || input.Username != ""
	if hasProfile && (!learningUsername.MatchString(input.Username) || input.FirstName == "" || input.LastName == "" || len(input.FirstName) > 80 || len(input.LastName) > 80) {
		http.Error(w, "Enter your first name, last name, and a username of 3–30 letters, numbers, or underscores.", 400)
		return
	}
	if err := s.store.SelectLearningPath(r.Context(), id, input.Path, input.FirstName, input.LastName, input.Username); err != nil {
		var dbErr *pgconn.PgError
		if errors.As(err, &dbErr) && dbErr.Code == "23505" {
			http.Error(w, "That username is already taken. Please choose another.", 409)
			return
		}
		http.Error(w, "Could not save your learning path. Please retry.", 500)
		return
	}
	s.handleLearningPaths(w, r)
}
