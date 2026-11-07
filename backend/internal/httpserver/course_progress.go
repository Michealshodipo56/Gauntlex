package httpserver

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/courses"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"github.com/go-chi/chi/v5"
)

func (s *Server) handleCompleteCourseUnit(w http.ResponseWriter, r *http.Request) {
	userID, ok := requestUserID(w, r)
	if !ok {
		return
	}
	courseID := chi.URLParam(r, "courseID")
	slug := chi.URLParam(r, "unitSlug")
	unitExists := false
	switch courseID {
	case "typescript":
		_, unitExists = courses.TypeScriptUnitSlugs[slug]
	case "python":
		_, unitExists = courses.PythonUnitSlugs[slug]
	default:
		http.Error(w, "course not found", http.StatusNotFound)
		return
	}
	if !unitExists {
		http.Error(w, "course unit not found", http.StatusNotFound)
		return
	}
	if err := s.store.CompleteCourseUnit(r.Context(), userID, courseID, slug); err != nil {
		switch {
		case errors.Is(err, store.ErrCourseNotEnrolled):
			http.Error(w, "switch to this course before updating its progress", http.StatusConflict)
		case errors.Is(err, store.ErrCourseUnitLocked):
			http.Error(w, "course unit is locked", http.StatusForbidden)
		case errors.Is(err, store.ErrCourseUnitUnchecked):
			http.Error(w, err.Error(), http.StatusConflict)
		default:
			http.Error(w, "could not update course progress", http.StatusInternalServerError)
		}
		return
	}
	progress, err := s.store.CourseProgressForUser(r.Context(), userID, courseID)
	if err != nil {
		http.Error(w, "course progress was updated but could not be reloaded", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, progress)
}

func (s *Server) handleCheckPythonUnit(w http.ResponseWriter, r *http.Request) {
	userID, ok := requestUserID(w, r)
	if !ok {
		return
	}
	slug := chi.URLParam(r, "unitSlug")
	if _, ok := courses.PythonUnitSlugs[slug]; !ok {
		http.Error(w, "challenge not found", http.StatusNotFound)
		return
	}
	var input struct {
		Files map[string]string `json:"files"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 250000)
	if json.NewDecoder(r.Body).Decode(&input) != nil || len(input.Files) == 0 {
		http.Error(w, "valid source files are required", http.StatusBadRequest)
		return
	}
	request, err := courses.PreparePythonCheck(slug, input.Files)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := s.store.EnsureActiveCourse(r.Context(), userID, "python"); err != nil {
		http.Error(w, "select Python before checking a challenge", http.StatusConflict)
		return
	}
	progress, err := s.store.CourseProgressForUser(r.Context(), userID, "python")
	if err != nil {
		http.Error(w, "could not load course progress", http.StatusInternalServerError)
		return
	}
	if !slices.Contains(progress.Unlocked, slug) && !slices.Contains(progress.Completed, slug) {
		http.Error(w, "challenge is locked", http.StatusForbidden)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
	defer cancel()
	result, err := s.runner.Run(ctx, request)
	if err != nil {
		http.Error(w, "challenge checks are temporarily unavailable", http.StatusBadGateway)
		return
	}
	passed := result.ExitCode == 0 && !result.TimedOut
	if err := s.store.RecordCourseUnitCheck(r.Context(), userID, "python", slug, passed); err != nil {
		http.Error(w, "could not save challenge check", http.StatusConflict)
		return
	}
	// Return a safe summary rather than tracebacks containing hidden assertions.
	message := "Checks failed. Review the requirements and examples, then try again."
	if passed {
		message = "Challenge checks passed."
	}
	if result.TimedOut {
		message = "Checks exceeded the time limit. Look for a loop or operation that does not finish."
	}
	encoded, _ := json.Marshal(input.Files)
	if err := s.store.RecordExecution(r.Context(), userID, "python", encoded, message, "", result.ExitCode, result.TimedOut, result.DurationMS); err != nil {
		http.Error(w, "could not record challenge execution", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"passed": passed, "stdout": message, "stderr": "", "exitCode": result.ExitCode, "timedOut": result.TimedOut, "durationMS": result.DurationMS})
}
