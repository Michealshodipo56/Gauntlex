package httpserver

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"github.com/Michealshodipo56/gauntlex/backend/internal/ai"
	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

type Server struct {
	router *chi.Mux
	store  *store.Store
	ai     ai.Client
	runner sandbox.Runner
}

func New(st *store.Store, aiClient ai.Client, runner sandbox.Runner, frontendOrigin string) *Server {
	s := &Server{
		router: chi.NewRouter(),
		store:  st,
		ai:     aiClient,
		runner: runner,
	}

	origins := []string{
		"http://localhost:*",
		"http://127.0.0.1:*",
		"https://*.vercel.app",
		"https://gauntlex.vercel.app",
	}
	if frontendOrigin != "" {
		for _, o := range strings.Split(frontendOrigin, ",") {
			o = strings.TrimSpace(o)
			if o != "" {
				origins = append(origins, o)
			}
		}
	}

	s.router.Use(middleware.Logger)
	s.router.Use(middleware.Recoverer)
	s.router.Use(cors.Handler(cors.Options{
		AllowedOrigins:   origins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Authorization", "Content-Type", "Accept"},
		AllowCredentials: true,
	}))

	s.routes()
	return s
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.router.ServeHTTP(w, r)
}

func (s *Server) routes() {
	s.router.Get("/health", s.handleHealth)
	s.router.Get("/api/shares/{shareID}", s.handleGetShare)

	s.router.Route("/api", func(r chi.Router) {
		r.Use(requireAuth)
		r.Get("/me/current-subject", s.handleCurrentSubject)
		r.Get("/me/progress", s.handleProgress)
		r.Post("/guide", s.handleGuide)
		r.Post("/audit", s.handleAudit)
		r.Get("/me/platform-state", s.handleGetPlatformState)
		r.Put("/me/platform-state", s.handleSavePlatformState)
		r.Get("/me/profile", s.handleProfile)
		r.Put("/me/profile", s.handleSaveProfile)
		r.Delete("/me", s.handleDeleteMe)
		r.Get("/me/preferences", s.handlePreferences)
		r.Put("/me/preferences", s.handleSavePreferences)
		r.Get("/notes", s.handleNotes)
		r.Post("/notes", s.handleSaveNote)
		r.Delete("/notes/{noteID}", s.handleDeleteNote)
		r.Get("/notifications", s.handleNotifications)
		r.Put("/notifications/read-all", s.handleReadAllNotifications)
		r.Put("/notifications/{notificationID}/read", s.handleReadNotification)
		r.Get("/community/leaderboard", s.handleLeaderboard)
		r.Get("/special-events/active", s.handleSpecialEvent)
		r.Post("/execute", s.handleExecute)
		r.Post("/shares", s.handleCreateShare)
	})
}

func (s *Server) handleProgress(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
		return
	}
	progress, err := s.store.ProgressForUser(r.Context(), userID)
	if err != nil {
		http.Error(w, "failed to load progress: "+err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, progress)
}

func (s *Server) handleGetPlatformState(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
		return
	}
	state, err := s.store.PlatformState(r.Context(), userID)
	if err != nil {
		http.Error(w, "failed to load platform state", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]json.RawMessage{"state": state})
}

func (s *Server) handleSavePlatformState(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
		return
	}
	var body struct {
		State json.RawMessage `json:"state"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || !json.Valid(body.State) {
		http.Error(w, "valid state is required", http.StatusBadRequest)
		return
	}
	if err := s.store.SavePlatformState(r.Context(), userID, body.State); err != nil {
		http.Error(w, "failed to save platform state", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type auditRequest struct {
	SubmissionID   string   `json:"submissionId"`
	SubjectSlug    string   `json:"subjectSlug"`
	SubjectContent string   `json:"subjectContent"`
	AuditContent   string   `json:"auditContent"`
	Code           string   `json:"code"`
	Questions      []string `json:"questions"`
	Answers        []string `json:"answers"`
}

func (s *Server) handleAudit(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
		return
	}
	var input auditRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil || input.SubmissionID == "" || input.SubjectSlug == "" || len(input.Answers) == 0 {
		http.Error(w, "an evaluated submission and audit answers are required", http.StatusBadRequest)
		return
	}
	allowed, err := s.store.SubmissionAwaitingAudit(r.Context(), userID, input.SubmissionID)
	if err != nil {
		http.Error(w, "failed to verify submission", http.StatusInternalServerError)
		return
	}
	if !allowed {
		http.Error(w, "audit is only available after server-side tests pass", http.StatusForbidden)
		return
	}
	prompt := "Evaluate whether the learner genuinely understands their submitted solution. Use the subject, official audit material, code, questions, and answers below. Reply on the first line with exactly PASS or FAIL, then give concise constructive feedback. Do not reward answer length alone.\n\nSubject: " + input.SubjectSlug + "\n\nBrief:\n" + input.SubjectContent + "\n\nOfficial audit:\n" + input.AuditContent + "\n\nSubmitted code:\n" + input.Code
	for i := range input.Answers {
		question := ""
		if i < len(input.Questions) {
			question = input.Questions[i]
		}
		prompt += "\n\nQuestion: " + question + "\nAnswer: " + input.Answers[i]
	}
	response, err := s.ai.Complete(r.Context(), ai.CompleteRequest{
		Messages: []ai.Message{
			{Role: "system", Content: "You are Gauntlex AI Auditor. You are independent from the AI Guide. Evaluate demonstrated understanding rigorously and fairly."},
			{Role: "user", Content: prompt},
		},
		MaxTokens: 500, Temperature: 0.1,
	})
	if err != nil {
		http.Error(w, "AI auditor is temporarily unavailable", http.StatusBadGateway)
		return
	}
	passed := len(response.Content) >= 4 && response.Content[:4] == "PASS"
	if err := s.store.FinishAudit(r.Context(), userID, input.SubmissionID, response.Content, passed); err != nil {
		http.Error(w, "failed to save audit result", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"passed": passed, "feedback": response.Content})
}

type guideRequest struct {
	Message        string `json:"message"`
	SubjectSlug    string `json:"subjectSlug"`
	SubjectContent string `json:"subjectContent"`
	Attempts       int    `json:"attempts"`
}

func (s *Server) handleGuide(w http.ResponseWriter, r *http.Request) {
	var input guideRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil || input.Message == "" {
		http.Error(w, "message is required", http.StatusBadRequest)
		return
	}

	contextPrompt := "You are Gauntlex AI Guide. Help learners reason about programming tasks without giving them a complete solution or runnable answer. Be concise, Socratic, encouraging, and ask a useful follow-up question."
	if input.SubjectContent != "" {
		contextPrompt += "\n\nActive subject: " + input.SubjectSlug + "\nSubject brief:\n" + input.SubjectContent
	}
	if input.Attempts > 0 {
		contextPrompt += "\nThe learner has made failed attempts. Increase hint specificity while still withholding a complete runnable solution."
	}

	response, err := s.ai.Complete(r.Context(), ai.CompleteRequest{
		Messages: []ai.Message{
			{Role: "system", Content: contextPrompt},
			{Role: "user", Content: input.Message},
		},
		MaxTokens: 400, Temperature: 0.4,
	})
	if err != nil {
		http.Error(w, "AI guide is temporarily unavailable", http.StatusBadGateway)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": response.Content})
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleCurrentSubject(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
		return
	}

	ctx := r.Context()
	if err := s.store.EnsureUserInitialized(ctx, userID); err != nil {
		http.Error(w, "failed to initialize progress: "+err.Error(), http.StatusInternalServerError)
		return
	}

	subject, err := s.store.CurrentSubjectForUser(ctx, userID)
	if err != nil {
		http.Error(w, "failed to load current subject: "+err.Error(), http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, subject)
}

// Shutdown allows main.go to release resources (currently just the store's
// pool; kept as a method here so the server owns its own lifecycle).
func (s *Server) Shutdown(_ context.Context) error {
	s.store.Close()
	return nil
}
