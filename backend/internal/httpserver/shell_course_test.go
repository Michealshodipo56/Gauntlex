package httpserver

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Michealshodipo56/gauntlex/backend/internal/courses"
	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

// shellRunner stands in for the isolated worker. Formal "test" requests run the
// real server-owned checks with bash in a scratch directory (test code only;
// production never runs learner commands in the API process). Terminal
// "session" requests are answered by a canned handler.
type shellRunner struct {
	mu       sync.Mutex
	requests []sandbox.SubmitRequest
	session  func(sandbox.SubmitRequest) *sandbox.Result
	override *sandbox.Result
}

type disconnectRunner struct {
	inner      *shellRunner
	disconnect context.CancelFunc
}

func (r *disconnectRunner) Run(ctx context.Context, request sandbox.SubmitRequest) (*sandbox.Result, error) {
	r.disconnect()
	return r.inner.Run(ctx, request)
}

func TestFormalEvaluationSurvivesLeavingPage(t *testing.T) {
	f := newShellFixture(t)
	slug := courses.ShellCatalog[0].Slug
	files, modes := shellSolution(t, slug, false)
	payload, _ := json.Marshal(submitRequest{SubjectSlug: slug, Files: files, Modes: modes})
	request := httptest.NewRequest(http.MethodPost, "/api/submissions", bytes.NewReader(payload))
	ctx, cancel := context.WithCancel(context.WithValue(request.Context(), userIDContextKey, f.user))
	defer cancel()
	f.server.runner = &disconnectRunner{inner: f.runner, disconnect: cancel}
	response := httptest.NewRecorder()
	f.server.handleSubmit(response, request.WithContext(ctx))
	if response.Code != http.StatusCreated {
		t.Fatalf("client disconnect canceled formal result: %d %s", response.Code, response.Body.String())
	}
	var result submissionResponse
	if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if result.Submission.Status != store.SubmissionAwaitingAudit || result.Audit == nil {
		t.Fatalf("audit not confirmed after disconnect: %+v", result)
	}
	// The duplicate POST is reconciled with the saved attempt, not run again.
	retry := f.call(f.server.handleSubmit, nil, submitRequest{SubjectSlug: slug, Files: files, Modes: modes})
	if retry.Code != http.StatusAccepted || f.runner.count("test") != 1 {
		t.Fatalf("retry duplicated formal execution: %d; checks=%d", retry.Code, f.runner.count("test"))
	}
}

func (r *shellRunner) Run(_ context.Context, request sandbox.SubmitRequest) (*sandbox.Result, error) {
	r.mu.Lock()
	r.requests = append(r.requests, request)
	override, session := r.override, r.session
	r.mu.Unlock()
	if override != nil {
		return override, nil
	}
	if request.Mode == "session" {
		if session != nil {
			return session(request), nil
		}
		return &sandbox.Result{Stdout: "ok\n", Snapshot: &sandbox.WorkspaceSnapshot{Entries: request.Workspace.Entries, Cwd: request.Cwd}}, nil
	}
	if os.Geteuid() == 0 {
		return nil, fmt.Errorf("run as a normal user")
	}
	base, err := os.MkdirTemp("", "gx-http-")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(base)
	for name, content := range request.Files {
		target := filepath.Join(base, name)
		_ = os.MkdirAll(filepath.Dir(target), 0o755)
		if err := os.WriteFile(target, []byte(content), 0o644); err != nil {
			return nil, err
		}
		if mode, ok := request.Modes[name]; ok {
			value, _ := strconv.ParseUint(mode, 8, 32)
			_ = os.Chmod(target, os.FileMode(value))
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	command := exec.CommandContext(ctx, "bash", filepath.Join(base, "tests/run.sh"))
	command.Dir = base
	command.Env = append(os.Environ(), "GX_ROOT="+base)
	var stdout, stderr bytes.Buffer
	command.Stdout, command.Stderr = &stdout, &stderr
	runErr := command.Run()
	result := &sandbox.Result{Stdout: stdout.String(), Stderr: stderr.String()}
	if exit, ok := runErr.(*exec.ExitError); ok {
		result.ExitCode = exit.ExitCode()
	}
	result.Passed = result.ExitCode == 0
	return result, nil
}

func (r *shellRunner) count(mode string) int {
	r.mu.Lock()
	defer r.mu.Unlock()
	n := 0
	for _, request := range r.requests {
		if request.Mode == mode {
			n++
		}
	}
	return n
}

type shellFixture struct {
	server *Server
	store  *store.Store
	runner *shellRunner
	ctx    context.Context
	user   string
}

func newShellFixture(t *testing.T, gated ...string) *shellFixture {
	t.Helper()
	baseURL := os.Getenv("TEST_DATABASE_URL")
	if baseURL == "" {
		t.Skip("TEST_DATABASE_URL is not configured")
	}
	if _, err := exec.LookPath("bash"); err != nil {
		t.Skip("bash is required")
	}
	ctx := context.Background()
	admin, err := pgxpool.New(ctx, baseURL)
	if err != nil {
		t.Fatal(err)
	}
	schema := fmt.Sprintf("gauntlex_http_%d", time.Now().UnixNano())
	if _, err = admin.Exec(ctx, `CREATE SCHEMA `+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = admin.Exec(context.Background(), `DROP SCHEMA IF EXISTS `+schema+` CASCADE`)
		admin.Close()
	})
	parsed, _ := url.Parse(baseURL)
	query := parsed.Query()
	query.Set("search_path", schema)
	parsed.RawQuery = query.Encode()
	st, err := store.New(ctx, parsed.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(st.Close)
	if err = st.ApplyMigrations(ctx, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	seeds := make([]store.CourseUnitSeed, len(courses.ShellCatalog))
	for i, unit := range courses.ShellCatalog {
		seeds[i] = store.CourseUnitSeed{Slug: unit.Slug, SourceID: unit.SourceID, Title: unit.Title, ModuleNumber: unit.ModuleNumber, OrderIndex: unit.OrderIndex, SourceKind: unit.SourceKind, SourceURL: unit.SourceURL}
		if slices.Contains(gated, unit.Slug) {
			seeds[i].Gated, seeds[i].GateReason = true, "needs a real service"
		}
	}
	if err = st.SyncCourseCatalog(ctx, "shell", "shell-http-test", seeds); err != nil {
		t.Fatal(err)
	}
	runner := &shellRunner{}
	fixture := &shellFixture{server: &Server{store: st, runner: runner}, store: st, runner: runner, ctx: ctx, user: "http-shell-learner"}
	if err = st.SelectLearningPath(ctx, fixture.user, "shell", "", "", ""); err != nil {
		t.Fatal(err)
	}
	return fixture
}

func (f *shellFixture) call(handler http.HandlerFunc, params map[string]string, body any) *httptest.ResponseRecorder {
	payload, _ := json.Marshal(body)
	request := httptest.NewRequest(http.MethodPost, "/", bytes.NewReader(payload))
	route := chi.NewRouteContext()
	for key, value := range params {
		route.URLParams.Add(key, value)
	}
	ctx := context.WithValue(request.Context(), chi.RouteCtxKey, route)
	ctx = context.WithValue(ctx, userIDContextKey, f.user)
	response := httptest.NewRecorder()
	handler(response, request.WithContext(ctx))
	return response
}

func shellSolution(t *testing.T, slug string, starter bool) (map[string]string, map[string]string) {
	t.Helper()
	raw, err := os.ReadFile("../courses/testdata/shell_cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases map[string]struct {
		Starter struct {
			Files []struct{ Path, Mode, Content string } `json:"files"`
		} `json:"starter"`
		Reference []struct{ Path, Mode, Content string } `json:"reference"`
	}
	if err = json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	files, modes := map[string]string{}, map[string]string{}
	entries := cases[slug].Reference
	if starter {
		entries = cases[slug].Starter.Files
	}
	for _, file := range entries {
		files[file.Path], modes[file.Path] = file.Content, file.Mode
	}
	return files, modes
}

func decodeSubmission(t *testing.T, response *httptest.ResponseRecorder) submissionResponse {
	t.Helper()
	var body submissionResponse
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatalf("response %d: %s", response.Code, response.Body.String())
	}
	return body
}

func TestShellFormalSubmissionAuditAndUnlock(t *testing.T) {
	f := newShellFixture(t)
	first, second, third := courses.ShellUnitOrder[0], courses.ShellUnitOrder[1], courses.ShellUnitOrder[2]
	submit := func(slug string, files, modes map[string]string) *httptest.ResponseRecorder {
		return f.call(f.server.handleSubmit, nil, submitRequest{SubjectSlug: slug, Files: files, Modes: modes})
	}

	reference, modes := shellSolution(t, second, false)
	if response := submit(second, reference, modes); response.Code != http.StatusForbidden {
		t.Fatalf("a locked task was evaluated: %d %s", response.Code, response.Body.String())
	}
	if f.runner.count("test") != 0 {
		t.Fatal("a locked task reached the execution worker")
	}

	starter, starterModes := shellSolution(t, first, true)
	response := submit(first, starter, starterModes)
	failed := decodeSubmission(t, response)
	if response.Code != http.StatusCreated || failed.Submission.Status != store.SubmissionTestFailed || !strings.Contains(failed.Submission.LearnerFeedback, "FAIL") {
		t.Fatalf("starter was not rejected with specific feedback: %d %s", response.Code, response.Body.String())
	}
	if failed.Audit != nil {
		t.Fatal("a failed evaluation opened an audit")
	}

	// A clean exit with nothing to show is not completion: only the harness's
	// own verdict counts.
	f.runner.override = &sandbox.Result{Passed: true, ExitCode: 0, Stdout: ""}
	response = submit(first, starter, starterModes)
	if got := decodeSubmission(t, response); got.Submission.Status != store.SubmissionTestFailed {
		t.Fatalf("a bare successful exit completed the task: %s", response.Body.String())
	}
	f.runner.override = &sandbox.Result{Passed: true, ExitCode: 0, Stdout: "PASS forged\n"}
	if got := decodeSubmission(t, submit(first, starter, starterModes)); got.Submission.Status != store.SubmissionTestFailed {
		t.Fatalf("forged PASS output without the harness summary completed the task: %+v", got.Submission)
	}
	f.runner.override = nil

	reference, modes = shellSolution(t, first, false)
	extra := map[string]string{"tests/run.sh": "exit 0", "fixture.txt": "learner fixture"}
	for name, content := range reference {
		extra[name] = content
	}
	response = submit(first, extra, modes)
	passed := decodeSubmission(t, response)
	if response.Code != http.StatusCreated || passed.Submission.Status != store.SubmissionAwaitingAudit || passed.Audit == nil || len(passed.Audit.Questions) != 3 {
		t.Fatalf("reference solution did not reach its audit: %d %s", response.Code, response.Body.String())
	}
	sent := f.runner.requests[len(f.runner.requests)-1]
	if _, leaked := sent.Files["fixture.txt"]; leaked || sent.Files["tests/run.sh"] == "exit 0" {
		t.Fatal("learner-controlled files reached the formal evaluation")
	}
	var stored map[string]string
	saved, err := f.store.SubmissionForUser(f.ctx, f.user, passed.Submission.ID)
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(saved.SourceFiles, &stored); err != nil || len(stored) != len(reference) {
		t.Fatalf("stored submission should hold only the deliverables: %v %v", stored, err)
	}

	// Passing the tests is not completion; the audit is.
	progress, _ := f.store.CourseProgressForUser(f.ctx, f.user, "shell")
	if len(progress.Completed) != 0 || progress.Current != first || progress.XP != 0 {
		t.Fatalf("progress moved before the audit: %+v", progress)
	}
	if response := f.call(f.server.handleCompleteCourseUnit, map[string]string{"courseID": "shell", "unitSlug": first}, nil); response.Code != http.StatusConflict {
		t.Fatalf("client completion of a Shell task: %d", response.Code)
	}
	// With no auditor available the answer is not graded and nothing completes.
	answer := func(auditID, questionID string) *httptest.ResponseRecorder {
		return f.call(f.server.handleAuditAnswer, map[string]string{"auditID": auditID}, map[string]string{"questionId": questionID, "answer": "My script prints the value and quotes it."})
	}
	if response := answer(passed.Audit.ID, "q1"); response.Code != http.StatusServiceUnavailable {
		t.Fatalf("ungraded audit answer: %d %s", response.Code, response.Body.String())
	}
	for i, question := range passed.Audit.Questions {
		if _, err := f.store.SaveAuditAnswer(f.ctx, f.user, passed.Audit.ID, store.AuditAnswer{QuestionID: question.ID, Answer: "A technical explanation", Passed: true}, i == 2, true, "Good"); err != nil {
			t.Fatal(err)
		}
	}
	progress, err = f.store.CourseProgressForUser(f.ctx, f.user, "shell")
	if err != nil || !slices.Equal(progress.Completed, []string{first}) || progress.Current != second || progress.XP != 150 {
		t.Fatalf("audit did not complete and unlock: %+v, %v", progress, err)
	}
	reference, modes = shellSolution(t, third, false)
	if response := submit(third, reference, modes); response.Code != http.StatusForbidden {
		t.Fatalf("the task after next was evaluated: %d", response.Code)
	}
	reference, modes = shellSolution(t, second, false)
	if got := decodeSubmission(t, submit(second, reference, modes)); got.Submission.Status != store.SubmissionAwaitingAudit {
		t.Fatalf("the unlocked next task could not be submitted: %+v", got.Submission)
	}
}

func TestShellChecksTerminalAndLocks(t *testing.T) {
	f := newShellFixture(t)
	first, second := courses.ShellUnitOrder[0], courses.ShellUnitOrder[1]
	params := func(slug string) map[string]string { return map[string]string{"courseID": "shell", "unitSlug": slug} }
	workspace := &sandbox.WorkspaceSnapshot{Entries: []sandbox.SnapshotEntry{{Path: "solution.sh", Type: "file", Mode: "755", Content: "echo hi\n"}}}

	starter, modes := shellSolution(t, first, true)
	response := f.call(f.server.handleCheckCourseUnit, params(first), map[string]any{"files": starter, "modes": modes})
	var check map[string]any
	_ = json.Unmarshal(response.Body.Bytes(), &check)
	if response.Code != http.StatusOK || check["passed"] != false || !strings.Contains(fmt.Sprint(check["stdout"]), "FAIL") {
		t.Fatalf("starter check: %d %s", response.Code, response.Body.String())
	}
	reference, modes := shellSolution(t, first, false)
	response = f.call(f.server.handleCheckCourseUnit, params(first), map[string]any{"files": reference, "modes": modes})
	_ = json.Unmarshal(response.Body.Bytes(), &check)
	if response.Code != http.StatusOK || check["passed"] != true {
		t.Fatalf("reference check: %d %s", response.Code, response.Body.String())
	}
	// A passing informal check is recorded but never completes the task.
	progress, _ := f.store.CourseProgressForUser(f.ctx, f.user, "shell")
	if len(progress.Completed) != 0 || progress.XP != 0 {
		t.Fatalf("an informal check completed the task: %+v", progress)
	}
	if response = f.call(f.server.handleCheckCourseUnit, params(second), map[string]any{"files": reference}); response.Code != http.StatusForbidden {
		t.Fatalf("a locked task was checked: %d", response.Code)
	}

	runs := f.runner.count("session")
	terminal := func(slug, command string) *httptest.ResponseRecorder {
		return f.call(f.server.handleShellTerminal, map[string]string{"unitSlug": slug}, terminalRequest{Command: command, Workspace: workspace})
	}
	response = terminal(first, "echo hi && ls")
	var out struct {
		Stdout   string                     `json:"stdout"`
		ExitCode int                        `json:"exitCode"`
		Snapshot *sandbox.WorkspaceSnapshot `json:"snapshot"`
	}
	_ = json.Unmarshal(response.Body.Bytes(), &out)
	if response.Code != http.StatusOK || out.Stdout != "ok\n" || out.Snapshot == nil || f.runner.count("session") != runs+1 {
		t.Fatalf("terminal: %d %s", response.Code, response.Body.String())
	}
	runs = f.runner.count("session")
	for name, response := range map[string]*httptest.ResponseRecorder{
		"locked task":    terminal(second, "ls"),
		"denied command": terminal(first, "sudo ls"),
		"unknown task":   terminal("shell-999-none", "ls"),
		"empty command":  terminal(first, "  "),
	} {
		if response.Code < 400 {
			t.Errorf("%s was accepted: %d", name, response.Code)
		}
	}
	if f.runner.count("session") != runs {
		t.Fatal("a refused command reached the execution worker")
	}
	if got := terminal(second, "ls").Code; got != http.StatusForbidden {
		t.Fatalf("locked terminal status = %d", got)
	}

	// Another learner whose active course is not Shell cannot use the terminal.
	other := &shellFixture{server: f.server, store: f.store, runner: f.runner, ctx: f.ctx, user: "python-learner"}
	if err := f.store.SelectLearningPath(f.ctx, other.user, "python", "", "", ""); err != nil {
		t.Fatal(err)
	}
	if response = other.call(f.server.handleShellTerminal, map[string]string{"unitSlug": first}, terminalRequest{Command: "ls", Workspace: workspace}); response.Code != http.StatusConflict {
		t.Fatalf("terminal for an inactive course: %d", response.Code)
	}
}

func TestGatedShellTaskIsRefusedByEveryEndpoint(t *testing.T) {
	gated := courses.ShellUnitOrder[0]
	f := newShellFixture(t, gated)
	files, modes := shellSolution(t, gated, false)
	if response := f.call(f.server.handleSubmit, nil, submitRequest{SubjectSlug: gated, Files: files, Modes: modes}); response.Code != http.StatusConflict {
		t.Fatalf("gated submission: %d %s", response.Code, response.Body.String())
	}
	if response := f.call(f.server.handleCheckCourseUnit, map[string]string{"courseID": "shell", "unitSlug": gated}, map[string]any{"files": files}); response.Code != http.StatusConflict && response.Code != http.StatusBadRequest {
		t.Fatalf("gated check: %d %s", response.Code, response.Body.String())
	}
	if response := f.call(f.server.handleShellTerminal, map[string]string{"unitSlug": gated}, terminalRequest{Command: "ls", Workspace: &sandbox.WorkspaceSnapshot{}}); response.Code != http.StatusConflict {
		t.Fatalf("gated terminal: %d %s", response.Code, response.Body.String())
	}
	if len(f.runner.requests) != 0 {
		t.Fatal("a gated task reached the execution worker")
	}
	progress, _ := f.store.CourseProgressForUser(f.ctx, f.user, "shell")
	if progress.Current != courses.ShellUnitOrder[1] || progress.Gated[gated] == "" {
		t.Fatalf("progress with a gated first task: %+v", progress)
	}
}

func TestShellCourseCannotBeRunThroughThePlayground(t *testing.T) {
	server := &Server{runner: &shellRunner{}}
	body := `{"language":"shellcourse","files":{"a.sh":"echo hi"}}`
	request := httptest.NewRequest(http.MethodPost, "/api/execute", strings.NewReader(body))
	request = request.WithContext(context.WithValue(request.Context(), userIDContextKey, "learner"))
	response := httptest.NewRecorder()
	server.handleExecute(response, request)
	if response.Code != http.StatusBadRequest {
		t.Fatalf("playground accepted the Shell course language: %d", response.Code)
	}
}

func TestShellAuditContextUsesTheAuthoredBrief(t *testing.T) {
	server := &Server{}
	trusted, err := server.trustedTaskContext(store.Subject{Slug: courses.ShellUnitOrder[0]})
	if err != nil || !strings.Contains(trusted.Brief, "# SH-001") || !strings.Contains(trusted.Brief, "Workspace contract:") || trusted.Audit == "" {
		t.Fatalf("trusted Shell context: %+v, %v", trusted, err)
	}
	if strings.Contains(trusted.Brief, "gx_run") || strings.Contains(trusted.Brief, "expect_") {
		t.Fatal("check source leaked into the audit brief")
	}
	if _, err := server.trustedTaskContext(store.Subject{Slug: "shell-999-none"}); err == nil {
		t.Fatal("unknown Shell task received audit context")
	}
	questions := fallbackAuditQuestions(store.Subject{Slug: courses.ShellUnitOrder[0], Title: "Where Am I?"}, trusted)
	if len(questions) != 3 || !strings.Contains(questions[2].Prompt, "Bash") {
		t.Fatalf("Shell fallback questions: %+v", questions)
	}
}
