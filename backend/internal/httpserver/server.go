package httpserver

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5"

	"github.com/Michealshodipo56/gauntlex/backend/internal/ai"
	"github.com/Michealshodipo56/gauntlex/backend/internal/curriculum"
	"github.com/Michealshodipo56/gauntlex/backend/internal/guide"
	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

type Server struct {
	router     *chi.Mux
	store      *store.Store
	ai         ai.Client
	runner     sandbox.Runner
	curriculum *curriculum.Resolver
	limiter    *requestLimiter
	roomLimit  *roomLimit
	rooms      playgroundRoomStorage
	auth       sessionTokenVerifier
}

func New(st *store.Store, aiClient ai.Client, runner sandbox.Runner, resolver *curriculum.Resolver, frontendOrigin string, neonAuthURL ...string) *Server {
	s := &Server{
		router:     chi.NewRouter(),
		store:      st,
		ai:         aiClient,
		runner:     runner,
		curriculum: resolver,
		limiter:    newRequestLimiter(),
		roomLimit:  newRoomLimit(),
		rooms:      st,
	}
	if len(neonAuthURL) > 0 && strings.TrimSpace(neonAuthURL[0]) != "" {
		s.auth = newNeonJWTVerifier(neonAuthURL[0])
	}

	origins := []string{"https://gauntlex.vercel.app"}
	if frontendOrigin != "" {
		for _, o := range strings.Split(frontendOrigin, ",") {
			o = strings.TrimSpace(o)
			if o != "" {
				origins = append(origins, o)
				if strings.HasPrefix(o, "http://localhost:") || strings.HasPrefix(o, "http://127.0.0.1:") {
					origins = append(origins, "http://localhost:*", "http://127.0.0.1:*")
				}
			}
		}
	}

	s.router.Use(func(next http.Handler) http.Handler {
		logged := middleware.Logger(next)
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Invite tokens are edit capabilities; access logs must not record them.
			if strings.HasPrefix(r.URL.Path, "/api/playground/rooms/") {
				next.ServeHTTP(w, r)
				return
			}
			logged.ServeHTTP(w, r)
		})
	})
	s.router.Use(middleware.Recoverer)
	s.router.Use(securityHeaders)
	s.router.Use(cors.Handler(cors.Options{
		AllowedOrigins:   origins,
		AllowedMethods:   []string{"GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Authorization", "Content-Type", "Accept"},
		AllowCredentials: true,
	}))

	s.routes()
	return s
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		next.ServeHTTP(w, r)
	})
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.router.ServeHTTP(w, r)
}

func (s *Server) routes() {
	s.router.Get("/health", s.handleHealth)
	s.router.Head("/health", s.handleHealth)
	s.router.Get("/ready", s.handleReady)
	s.router.Head("/ready", s.handleReady)
	s.registerPlaygroundGuestRoutes()
	s.router.Get("/api/shares/{shareID}", s.handleGetShare)
	s.router.Get("/api/playground/rooms/{roomID}", s.handlePlaygroundRoom)
	s.router.Put("/api/playground/rooms/{roomID}", s.handlePlaygroundRoom)
	s.router.With(limitSignupUsername).Post("/api/signup/username-availability", signupUsernameHandler(func(ctx context.Context, username string) (bool, error) {
		return s.store.UsernameAvailable(ctx, username, "")
	}))

	s.router.Route("/api", func(r chi.Router) {
		r.Use(requireAuth(s.auth))
		r.Get("/me/current-subject", s.handleCurrentSubject)
		r.Get("/me/progress", s.handleProgress)
		r.With(s.limitExpensive("course-check", 8)).Post("/courses/{courseID}/units/{unitSlug}/complete", s.handleCompleteCourseUnit)
		r.With(s.limitExpensive("course-check", 8)).Post("/courses/python/units/{unitSlug}/check", s.handleCheckPythonUnit)
		r.With(s.limitExpensive("course-check", 8)).Post("/courses/{courseID}/units/{unitSlug}/check", s.handleCheckCourseUnit)
		r.With(s.limitExpensive("shell-terminal", 30)).Post("/courses/shell/units/{unitSlug}/terminal", s.handleShellTerminal)
		r.Post("/me/progress/reset", s.handleResetProgress)
		r.With(s.limitExpensive("guide", 20)).Post("/guide", s.handleGuide)
		r.Get("/subjects/{subjectSlug}/access", s.handleSubjectAccess)
		r.With(s.limitExpensive("submission", 8)).Post("/submissions", s.handleSubmit)
		r.Get("/submissions/{submissionID}", s.handleSubmission)
		r.With(s.limitExpensive("audit-session", 8)).Post("/submissions/{submissionID}/audit-session", s.handlePrepareAudit)
		r.Get("/audit-sessions/{auditID}", s.handleAuditSession)
		r.With(s.limitExpensive("audit-answer", 20)).Post("/audit-sessions/{auditID}/answers", s.handleAuditAnswer)
		r.Get("/me/platform-state", s.handleGetPlatformState)
		r.Put("/me/platform-state", s.handleSavePlatformState)
		r.Get("/me/profile", s.handleProfile)
		r.With(s.limitExpensive("account-export", 3)).Get("/me/export", s.handleAccountExport)
		r.Put("/me/profile", s.handleSaveProfile)
		r.Delete("/me", s.handleDeleteMe)
		r.Get("/me/preferences", s.handlePreferences)
		r.Get("/me/learning-paths", s.handleLearningPaths)
		r.Put("/me/learning-paths", s.handleSelectLearningPath)
		r.Put("/me/preferences", s.handleSavePreferences)
		r.Get("/notes", s.handleNotes)
		r.Post("/notes", s.handleSaveNote)
		r.Delete("/notes/{noteID}", s.handleDeleteNote)
		r.Get("/notifications", s.handleNotifications)
		r.Put("/notifications/read-all", s.handleReadAllNotifications)
		r.Put("/notifications/{notificationID}/read", s.handleReadNotification)
		r.Get("/community/leaderboard", s.handleLeaderboard)
		r.Get("/special-events/active", s.handleSpecialEvent)
		r.With(s.limitExpensive("playground-terminal", 8)).Post("/playground/terminal", s.handlePlaygroundTerminal)
		r.Get("/playground/terminal/{terminalID}", s.handlePlaygroundTerminal)
		r.Put("/playground/terminal/{terminalID}", s.handlePlaygroundTerminal)
		r.Post("/playground/terminal/{terminalID}", s.handlePlaygroundTerminal)
		r.Delete("/playground/terminal/{terminalID}", s.handlePlaygroundTerminal)
		r.With(s.limitExpensive("execute", 30)).Post("/execute", s.handleExecute)
		r.Post("/shares", s.handleCreateShare)
		r.Post("/playground/rooms", s.handleCreatePlaygroundRoom)
	})
}

func (s *Server) handleProgress(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
		return
	}
	activePath, err := s.store.ActiveLearningPath(r.Context(), userID)
	if err != nil {
		http.Error(w, "failed to load active learning path", http.StatusInternalServerError)
		return
	}
	var progress *store.ProgressSnapshot
	if activePath == "typescript" || store.IsAuthoredCourse(activePath) {
		progress, err = s.store.CourseProgressForUser(r.Context(), userID, activePath)
	} else {
		progress, err = s.store.ProgressForUser(r.Context(), userID)
	}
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
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2_000_000)).Decode(&body); err != nil || !json.Valid(body.State) {
		http.Error(w, "valid state is required", http.StatusBadRequest)
		return
	}
	if err := s.store.SavePlatformState(r.Context(), userID, body.State); err != nil {
		http.Error(w, "failed to save platform state", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

const guideWorkspaceRules = `
Gauntlex workspace rules. These describe the product the learner is using. Never invent a different editor, save step, or button:
- Code is edited in the workspace. There is no Save button and no separate save step. The editor already holds the current files. Never tell the learner to save a file.
- In the standard task workspace, including Python tasks, the learner tries a program by typing the real command in the terminal and pressing Enter. Examples: python main.py, python3 main.py, node main.js, go run . Use the filename open in the editor. Do not tell them to click a Run button, a Test button, or a Run/Test button on this screen.
- The Playground is a different screen and has a Run button. A few focused course screens may instead show a button labeled "Run challenge checks". Mention a button only for the screen the learner is actually on.
- When a task is finished, the learner clicks "Submit for Evaluation". That submits the current editor contents for the hidden tests. Do not tell them to save, download, or commit first.
- After those tests pass, the learner completes the audit.`

type guideRequest struct {
	Message     string `json:"message"`
	SubjectSlug string `json:"subjectSlug"`
	Mode        string `json:"mode"`
}

func (s *Server) handleGuide(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromContext(r.Context())
	if !ok {
		http.Error(w, "missing user", http.StatusUnauthorized)
		return
	}
	var input guideRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 256_000))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil {
		http.Error(w, "message is required", http.StatusBadRequest)
		return
	}
	input.Message = strings.TrimSpace(input.Message)
	input.SubjectSlug = strings.TrimSpace(input.SubjectSlug)
	input.Mode = strings.ToLower(strings.TrimSpace(input.Mode))
	if input.Message == "" {
		http.Error(w, "message is required", http.StatusBadRequest)
		return
	}
	if len(input.Message) > 32000 {
		http.Error(w, "message is too large", http.StatusRequestEntityTooLarge)
		return
	}

	contextPrompt := guideRole + guideWorkspaceRules
	var openedTitle, brief string
	var attempts int
	switch input.Mode {
	case "playground":
		contextPrompt += "\nYou are in the Playground, not in a course workspace. Help with the provided code, question, or terminal output. You may answer explicitly asked platform questions, but do not assume an assignment is open or claim Playground work affects progress."
	case "platform":
		if input.SubjectSlug != "" {
			http.Error(w, "platform mode does not accept a subject slug", http.StatusBadRequest)
			return
		}
		contextPrompt += "\nThis is the general AI Guide page. No task workspace is open here. Use the recorded active course and current task when answering learner progress questions."
	case "", "course":
		if input.SubjectSlug == "" {
			http.Error(w, "subject slug is required", http.StatusBadRequest)
			return
		}
		if strings.HasPrefix(input.SubjectSlug, "typescript-") {
			title, err := s.store.GuideTypeScriptUnit(r.Context(), userID, input.SubjectSlug)
			if errors.Is(err, pgx.ErrNoRows) {
				http.Error(w, "task is locked or unavailable in the active course", http.StatusForbidden)
				return
			}
			if err != nil {
				http.Error(w, "could not look up the task", http.StatusServiceUnavailable)
				return
			}
			openedTitle = title
			contextPrompt += "\nThis is a focused TypeScript challenge. Use the instructions and controls on this course screen. Do not tell this learner to use the Core/Python submit-and-audit flow."
			break
		}
		subject, err := s.store.SubjectBySlug(r.Context(), input.SubjectSlug)
		if err != nil {
			http.Error(w, "task not found", http.StatusNotFound)
			return
		}
		allowed, err := s.store.CanAccessSubject(r.Context(), userID, subject.ID)
		if err != nil || !allowed {
			http.Error(w, "task is locked", http.StatusForbidden)
			return
		}
		trusted, err := s.trustedTaskContext(*subject)
		if err != nil {
			http.Error(w, "trusted task context unavailable", http.StatusInternalServerError)
			return
		}
		openedTitle, brief = subject.Title, trusted.Brief
		attempts = s.store.AttemptsForSubject(r.Context(), userID, subject.ID)
		if strings.HasPrefix(input.SubjectSlug, "python-") {
			contextPrompt += "\nThis is a Python task in the standard task workspace. Try the program by typing a command such as `python main.py` using the filename open in the editor. This screen has no Run button."
		}
		if strings.HasPrefix(input.SubjectSlug, "shell-") {
			contextPrompt += "\nThis is the Shell workspace. Edit files and try Bash commands in the terminal. Use Run challenge checks or the terminal check command before the audit; do not tell this learner to use the standard Submit for Evaluation button."
		}
	default:
		http.Error(w, "unrecognized Guide mode", http.StatusBadRequest)
		return
	}

	question := guideQuestion(input.Message)
	context := guideContext{References: guide.Retrieve(question)}
	openedSlug := ""
	if openedTitle != "" {
		openedSlug = input.SubjectSlug
		context.Opened = &guideOpenedTask{Slug: openedSlug, Title: openedTitle, PublicBrief: guide.Truncate(brief, 8000), Attempts: attempts}
	}
	if input.Mode != "playground" {
		ctx, cancel := contextWithGuideLookupTimeout(r.Context())
		path, pathErr := s.store.ActiveLearningPath(ctx, userID)
		progress, progressErr := s.store.GuideProgress(ctx, userID, question, openedSlug)
		cancel()
		if pathErr == nil && progressErr == nil {
			context.ActiveCourse = path
			context.LearnerProgress = progress
			context.ProgressAvailable = true
		} else {
			log.Printf("Guide progress lookup failed: path=%v, progress=%v", pathErr, progressErr)
		}
	}
	contextPrompt += formatGuideContext(context)

	response, err := s.ai.Complete(r.Context(), ai.CompleteRequest{
		Messages: []ai.Message{
			{Role: "system", Content: contextPrompt},
			{Role: "user", Content: input.Message},
		},
		MaxTokens: 1200, Temperature: 0.4,
	})
	if err != nil {
		log.Printf("AI guide completion failed for subject %q: %v", input.SubjectSlug, err)
		http.Error(w, "AI guide is temporarily unavailable", http.StatusBadGateway)
		return
	}
	message := ""
	if response != nil {
		message = strings.TrimSpace(response.Content)
	}
	if message == "" {
		log.Printf("AI guide returned an empty completion for subject %q", input.SubjectSlug)
		http.Error(w, "AI guide returned an empty response; please retry", http.StatusBadGateway)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": message})
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method == http.MethodHead {
		w.WriteHeader(http.StatusOK)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleReady(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if s.store == nil || s.runner == nil {
		http.Error(w, "service dependencies are not configured", http.StatusServiceUnavailable)
		return
	}
	if remote, ok := s.runner.(interface{ ReadinessAuthorized(string) bool }); ok && !remote.ReadinessAuthorized(r.Header.Get("Authorization")) {
		http.Error(w, "operator authorization is required", http.StatusUnauthorized)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	if err := s.store.Ping(ctx); err != nil {
		log.Printf("readiness database check failed: %v", err)
		http.Error(w, "database unavailable", http.StatusServiceUnavailable)
		return
	}
	if checker, ok := s.runner.(sandbox.ReadinessChecker); ok {
		if err := checker.Ready(ctx); err != nil {
			log.Printf("readiness execution check failed: %v", err)
			http.Error(w, "execution provider unverified or unavailable", http.StatusServiceUnavailable)
			return
		}
	}
	if r.Method == http.MethodHead {
		w.WriteHeader(http.StatusOK)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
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
