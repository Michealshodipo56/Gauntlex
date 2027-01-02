package httpserver

import (
	"net/http"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

// Export only the authenticated learner's server data. Reading all enrolled
// progress directly avoids changing their selected course or trusting a local
// snapshot from another browser.
func (s *Server) handleAccountExport(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	id, ok := requestUserID(w, r)
	if !ok {
		return
	}
	ctx := r.Context()
	profile, err := s.store.Profile(ctx, id)
	if err != nil {
		http.Error(w, "Could not export account data. Please retry.", http.StatusInternalServerError)
		return
	}
	prefs, err := s.store.UserPreferences(ctx, id)
	if err != nil {
		http.Error(w, "Could not export account data. Please retry.", http.StatusInternalServerError)
		return
	}
	paths, err := s.store.LearningPaths(ctx, id)
	if err != nil {
		http.Error(w, "Could not export account data. Please retry.", http.StatusInternalServerError)
		return
	}
	progress := map[string]*store.ProgressSnapshot{}
	for _, path := range paths.EnrolledPaths {
		if _, exported := progress[path]; exported {
			continue
		}
		var snapshot *store.ProgressSnapshot
		if path == "full-stack" {
			snapshot, err = s.store.ProgressForUser(ctx, id)
		} else {
			snapshot, err = s.store.CourseProgressForUser(ctx, id, path)
		}
		if err != nil {
			http.Error(w, "Could not export account data. Please retry.", http.StatusInternalServerError)
			return
		}
		progress[path] = snapshot
	}
	notes, err := s.store.Notes(ctx, id)
	if err != nil {
		http.Error(w, "Could not export account data. Please retry.", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, struct {
		ExportedAt       time.Time                          `json:"exportedAt"`
		Profile          *store.Profile                     `json:"profile"`
		Preferences      *store.Preferences                 `json:"preferences"`
		LearningPaths    *store.LearningPaths               `json:"learningPaths"`
		Progress         *store.ProgressSnapshot            `json:"progress"`
		ProgressByCourse map[string]*store.ProgressSnapshot `json:"progressByCourse"`
		Notes            []store.Note                       `json:"notes"`
	}{time.Now().UTC(), profile, prefs, paths, progress[paths.ActivePath], progress, notes})
}
