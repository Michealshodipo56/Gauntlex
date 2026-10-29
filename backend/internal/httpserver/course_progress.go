package httpserver

import (
	"errors"
	"net/http"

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
