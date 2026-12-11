package httpserver

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/courses"
	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"github.com/go-chi/chi/v5"
)

func courseUnitExists(courseID, slug string) (known bool, exists bool) {
	switch courseID {
	case "typescript":
		_, exists = courses.TypeScriptUnitSlugs[slug]
	case "python":
		_, exists = courses.PythonUnitSlugs[slug]
	case "shell":
		_, exists = courses.ShellUnitSlugs[slug]
	default:
		return false, false
	}
	return true, exists
}

func (s *Server) handleCompleteCourseUnit(w http.ResponseWriter, r *http.Request) {
	userID, ok := requestUserID(w, r)
	if !ok {
		return
	}
	courseID := chi.URLParam(r, "courseID")
	slug := chi.URLParam(r, "unitSlug")
	known, unitExists := courseUnitExists(courseID, slug)
	if !known {
		http.Error(w, "course not found", http.StatusNotFound)
		return
	}
	if !unitExists {
		http.Error(w, "course unit not found", http.StatusNotFound)
		return
	}
	if courseID == "typescript" && !typeScriptCourseOpen {
		http.Error(w, "TypeScript is temporarily closed while its task checks are completed.", http.StatusLocked)
		return
	}
	if courseID == "typescript" {
		var input struct {
			Files map[string]string `json:"files"`
		}
		r.Body = http.MaxBytesReader(w, r.Body, sandbox.MaxRequestBytes)
		decoder := json.NewDecoder(r.Body)
		decoder.DisallowUnknownFields()
		if decoder.Decode(&input) != nil || len(input.Files) != 1 {
			http.Error(w, "submit the TypeScript source for server verification", http.StatusBadRequest)
			return
		}
		request, err := courses.PrepareTypeScriptCheck(slug, input.Files["main.ts"])
		if errors.Is(err, courses.ErrTypeScriptCheckUnavailable) {
			http.Error(w, err.Error(), http.StatusUnprocessableEntity)
			return
		}
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		if !s.authoredUnitUnlocked(w, r, userID, courseID, slug) {
			return
		}
		if s.runner == nil {
			http.Error(w, "secure execution service is unavailable", http.StatusServiceUnavailable)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
		defer cancel()
		result, err := s.runner.Run(ctx, request)
		if err != nil {
			http.Error(w, "TypeScript checks are temporarily unavailable", http.StatusBadGateway)
			return
		}
		passed := result.Passed && result.ExitCode == 0 && !result.TimedOut
		if err := s.store.RecordCourseUnitCheck(r.Context(), userID, courseID, slug, passed); err != nil {
			http.Error(w, "could not record TypeScript check", http.StatusConflict)
			return
		}
		if !passed {
			http.Error(w, "The solution did not pass this unit's server checks. Review the objective and retry.", http.StatusUnprocessableEntity)
			return
		}
	}
	if err := s.store.CompleteCourseUnit(r.Context(), userID, courseID, slug); err != nil {
		switch {
		case errors.Is(err, store.ErrCourseNotEnrolled):
			http.Error(w, "switch to this course before updating its progress", http.StatusConflict)
		case errors.Is(err, store.ErrCourseUnitLocked):
			http.Error(w, "course unit is locked", http.StatusForbidden)
		case errors.Is(err, store.ErrCourseUnitUnchecked), errors.Is(err, store.ErrTypeScriptUnchecked):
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

// authoredUnitUnlocked reports whether the learner's active course is courseID
// and slug is unlocked or completed. Gated units are never unlocked. It writes
// the HTTP error itself when access is refused.
func (s *Server) authoredUnitUnlocked(w http.ResponseWriter, r *http.Request, userID, courseID, slug string) bool {
	if err := s.store.EnsureActiveCourse(r.Context(), userID, courseID); err != nil {
		http.Error(w, "switch to this course before using its tasks", http.StatusConflict)
		return false
	}
	progress, err := s.store.CourseProgressForUser(r.Context(), userID, courseID)
	if err != nil {
		http.Error(w, "could not load course progress", http.StatusInternalServerError)
		return false
	}
	if reason, gated := progress.Gated[slug]; gated {
		http.Error(w, "this task is not available yet: "+reason, http.StatusConflict)
		return false
	}
	if !slices.Contains(progress.Unlocked, slug) && !slices.Contains(progress.Completed, slug) {
		http.Error(w, "challenge is locked", http.StatusForbidden)
		return false
	}
	return true
}

// handleCheckPythonUnit is the original Python-only route, kept for clients
// that predate the generic course check endpoint.
func (s *Server) handleCheckPythonUnit(w http.ResponseWriter, r *http.Request) {
	s.checkCourseUnit(w, r, "python")
}

func (s *Server) handleCheckCourseUnit(w http.ResponseWriter, r *http.Request) {
	s.checkCourseUnit(w, r, chi.URLParam(r, "courseID"))
}

func (s *Server) checkCourseUnit(w http.ResponseWriter, r *http.Request, courseID string) {
	userID, ok := requestUserID(w, r)
	if !ok {
		return
	}
	if !store.IsAuthoredCourse(courseID) {
		http.Error(w, "this course does not have server-owned checks", http.StatusNotFound)
		return
	}
	slug := chi.URLParam(r, "unitSlug")
	if _, exists := courseUnitExists(courseID, slug); !exists {
		http.Error(w, "challenge not found", http.StatusNotFound)
		return
	}
	var input struct {
		Files map[string]string `json:"files"`
		Modes map[string]string `json:"modes"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, sandbox.MaxShellRequestBytes+64000)
	if json.NewDecoder(r.Body).Decode(&input) != nil || len(input.Files) == 0 {
		http.Error(w, "valid source files are required", http.StatusBadRequest)
		return
	}
	var request sandbox.SubmitRequest
	var err error
	switch courseID {
	case "shell":
		request, err = courses.PrepareShellCheck(slug, input.Files, input.Modes)
	default:
		request, err = courses.PreparePythonCheck(slug, input.Files)
	}
	if errors.Is(err, courses.ErrShellUnitGated) {
		http.Error(w, "this task is not available yet: "+gateReason(slug), http.StatusConflict)
		return
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if s.runner == nil {
		http.Error(w, "secure execution service is unavailable", http.StatusServiceUnavailable)
		return
	}
	if !s.authoredUnitUnlocked(w, r, userID, courseID, slug) {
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
	// Return a safe summary rather than tracebacks containing hidden assertions.
	message := "Checks failed. Review the requirements and examples, then try again."
	if courseID == "shell" {
		// The Shell harness writes learner-facing results: which requirement
		// failed, a hint and the program's actual output, never the check source.
		passed = courses.ShellCheckPassed(result.Stdout, result.ExitCode, result.TimedOut)
		if feedback := courses.ShellCheckFeedback(result.Stdout); feedback != "" {
			message = feedback
		}
	}
	if err := s.store.RecordCourseUnitCheck(r.Context(), userID, courseID, slug, passed); err != nil {
		http.Error(w, "could not save challenge check", http.StatusConflict)
		return
	}
	if passed {
		message = "Challenge checks passed."
		if courseID == "shell" {
			message = "Challenge checks passed. Submit for evaluation to finish this task."
		}
	}
	if result.TimedOut {
		message = "Checks exceeded the time limit. Look for a loop or operation that does not finish."
	}
	encoded, _ := json.Marshal(input.Files)
	if err := s.store.RecordExecution(r.Context(), userID, store.CourseExecutionLanguage(courseID), encoded, message, "", result.ExitCode, result.TimedOut, result.DurationMS); err != nil {
		http.Error(w, "could not record challenge execution", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"passed": passed, "stdout": message, "stderr": "", "exitCode": result.ExitCode, "timedOut": result.TimedOut, "durationMS": result.DurationMS})
}

func gateReason(slug string) string {
	reason, _ := courses.ShellUnitGated(slug)
	return reason
}

type terminalRequest struct {
	Command   string                     `json:"command"`
	Cwd       string                     `json:"cwd"`
	Workspace *sandbox.WorkspaceSnapshot `json:"workspace"`
}

// handleShellTerminal runs one learner command for a Shell task in the isolated
// worker. The API process never executes the command: it validates the unit's
// lock, applies the command policy, forwards the request and returns stdout,
// stderr, the exit status and the resulting workspace.
func (s *Server) handleShellTerminal(w http.ResponseWriter, r *http.Request) {
	userID, ok := requestUserID(w, r)
	if !ok {
		return
	}
	slug := chi.URLParam(r, "unitSlug")
	if _, exists := courses.ShellUnitSlugs[slug]; !exists {
		http.Error(w, "task not found", http.StatusNotFound)
		return
	}
	var input terminalRequest
	r.Body = http.MaxBytesReader(w, r.Body, sandbox.MaxShellRequestBytes*2+64000)
	if json.NewDecoder(r.Body).Decode(&input) != nil {
		http.Error(w, "a command and workspace are required", http.StatusBadRequest)
		return
	}
	request, err := courses.PrepareShellSession(input.Workspace, input.Cwd, input.Command)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if s.runner == nil {
		http.Error(w, "secure execution service is unavailable", http.StatusServiceUnavailable)
		return
	}
	if !s.authoredUnitUnlocked(w, r, userID, "shell", slug) {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 40*time.Second)
	defer cancel()
	result, err := s.runner.Run(ctx, request)
	if errors.Is(err, sandbox.ErrShellCourseUnsupported) {
		http.Error(w, "the Shell terminal requires the isolated execution worker", http.StatusServiceUnavailable)
		return
	}
	if err != nil {
		http.Error(w, terminalFailureMessage(err), http.StatusBadGateway)
		return
	}
	encoded, _ := json.Marshal(map[string]string{"command": input.Command})
	if err := s.store.RecordExecution(r.Context(), userID, store.CourseExecutionLanguage("shell"), encoded, result.Stdout, result.Stderr, result.ExitCode, result.TimedOut, result.DurationMS); err != nil {
		http.Error(w, "could not record terminal execution", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"stdout": result.Stdout, "stderr": result.Stderr, "exitCode": result.ExitCode, "timedOut": result.TimedOut, "durationMS": result.DurationMS, "snapshot": result.Snapshot})
}

// terminalFailureMessage shows the worker's learner-facing explanation when it
// gave one (for example, a command removed what the sandbox needs to report
// back) and a generic message otherwise.
func terminalFailureMessage(err error) string {
	const prefix = "execution worker returned "
	message := err.Error()
	if strings.HasPrefix(message, prefix) {
		if _, detail, found := strings.Cut(message, ": "); found && strings.TrimSpace(detail) != "" {
			return strings.TrimSpace(detail)
		}
	}
	return "the terminal is temporarily unavailable; please retry"
}
