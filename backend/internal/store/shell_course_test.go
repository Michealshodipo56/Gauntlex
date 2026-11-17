package store

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/courses"
)

func shellSeeds(gated ...string) []CourseUnitSeed {
	seeds := make([]CourseUnitSeed, len(courses.ShellCatalog))
	for index, unit := range courses.ShellCatalog {
		seeds[index] = CourseUnitSeed{Slug: unit.Slug, SourceID: unit.SourceID, Title: unit.Title, ModuleNumber: unit.ModuleNumber, OrderIndex: unit.OrderIndex, SourceKind: unit.SourceKind, SourceURL: unit.SourceURL}
		if slices.Contains(gated, unit.Slug) {
			seeds[index].Gated, seeds[index].GateReason = true, "needs a real network service"
		}
	}
	return seeds
}

func shellStore(t *testing.T, gated ...string) (*Store, context.Context) {
	t.Helper()
	st, ctx := integrationStore(t)
	if err := st.SyncCourseCatalog(ctx, "shell", "shell-test", shellSeeds(gated...)); err != nil {
		t.Fatal(err)
	}
	return st, ctx
}

// passShellUnit drives one unit through formal evaluation and a passed audit,
// exactly as the HTTP handlers do.
func passShellUnit(t *testing.T, ctx context.Context, st *Store, user, slug string) {
	t.Helper()
	subject, err := st.SubjectBySlug(ctx, slug)
	if err != nil {
		t.Fatal(err)
	}
	submission, err := st.CreateSubmission(ctx, user, *subject, "shell-course", json.RawMessage(`{"solution.sh":"echo ok"}`))
	if err != nil {
		t.Fatalf("submit %s: %v", slug, err)
	}
	if err = st.TransitionSubmission(ctx, user, submission.ID, SubmissionSubmitted, SubmissionTesting); err != nil {
		t.Fatal(err)
	}
	if err = st.RecordFormalResult(ctx, user, *submission, true, 0, false, 5, "All formal tests passed.", json.RawMessage(`{}`)); err != nil {
		t.Fatal(err)
	}
	questions := []AuditQuestion{{ID: "q1", Prompt: "Explain what your script does."}, {ID: "q2", Prompt: "How did you handle quoting?"}, {ID: "q3", Prompt: "What happens with missing input?"}}
	session, err := st.CreateAuditSession(ctx, user, *submission, questions)
	if err != nil {
		t.Fatal(err)
	}
	for i, q := range questions {
		if _, err = st.SaveAuditAnswer(ctx, user, session.ID, AuditAnswer{QuestionID: q.ID, Answer: "A technical explanation of the script", Passed: true}, i == len(questions)-1, true, "Good"); err != nil {
			t.Fatal(err)
		}
	}
}

func TestShellCourseSelectionOrderedUnlocksAndBackendLocks(t *testing.T) {
	st, ctx := shellStore(t)
	const user = "shell-flow-test"
	if !ValidLearningPath("shell") {
		t.Fatal("Shell must be a selectable course")
	}
	if err := st.SelectLearningPath(ctx, user, "shell", "", "", ""); err != nil {
		t.Fatal(err)
	}
	if active, _ := st.ActiveLearningPath(ctx, user); active != "shell" {
		t.Fatalf("active course = %q", active)
	}
	progress, err := st.CourseProgressForUser(ctx, user, "shell")
	if err != nil {
		t.Fatal(err)
	}
	first, second := courses.ShellUnitOrder[0], courses.ShellUnitOrder[1]
	if progress.Total != 76 || progress.Current != first || !slices.Equal(progress.Unlocked, []string{first}) || len(progress.Completed) != 0 {
		t.Fatalf("new learner progress: total=%d current=%q unlocked=%v", progress.Total, progress.Current, progress.Unlocked)
	}
	if len(progress.Locked) != 75 || len(progress.Gated) != 0 {
		t.Fatalf("locked=%d gated=%v", len(progress.Locked), progress.Gated)
	}

	// The server, not the browser, enforces the lock.
	locked, err := st.SubjectBySlug(ctx, second)
	if err != nil || locked.Title == "" || locked.OrderIndex != 2 {
		t.Fatalf("subject = %+v, %v", locked, err)
	}
	if allowed, _ := st.CanAccessSubject(ctx, user, second); allowed {
		t.Fatal("a locked Shell task was accessible")
	}
	if allowed, _ := st.CanAccessSubject(ctx, user, first); !allowed {
		t.Fatal("the first Shell task must be accessible")
	}
	if _, err = st.CreateSubmission(ctx, user, *locked, "shell-course", json.RawMessage(`{"solution.sh":"x"}`)); !errors.Is(err, ErrSubjectLocked) {
		t.Fatalf("locked submission: %v", err)
	}
	if err = st.RecordCourseUnitCheck(ctx, user, "shell", second, true); !errors.Is(err, ErrCourseUnitLocked) {
		t.Fatalf("locked check: %v", err)
	}
	if err = st.CompleteCourseUnit(ctx, user, "shell", first); !errors.Is(err, ErrCourseUnitUnchecked) {
		t.Fatalf("a client completion was accepted: %v", err)
	}

	passShellUnit(t, ctx, st, user, first)
	progress, err = st.CourseProgressForUser(ctx, user, "shell")
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(progress.Completed, []string{first}) || progress.Current != second || !slices.Equal(progress.AuditPassed, []string{first}) || progress.XP != 150 {
		t.Fatalf("after the first task: %+v", progress)
	}
	if allowed, _ := st.CanAccessSubject(ctx, user, second); !allowed {
		t.Fatal("the next task did not unlock")
	}
	third := courses.ShellUnitOrder[2]
	if allowed, _ := st.CanAccessSubject(ctx, user, third); allowed {
		t.Fatal("tasks must unlock one at a time")
	}
	if attempts := st.AttemptsForSubject(ctx, user, first); attempts != 1 {
		t.Fatalf("attempts = %d", attempts)
	}
	var xpRows int
	_ = st.pool.QueryRow(ctx, `SELECT count(*) FROM xp_events WHERE user_id=$1 AND source='course-unit' AND source_id=$2`, user, "shell:"+first).Scan(&xpRows)
	if xpRows != 1 {
		t.Fatalf("xp events = %d", xpRows)
	}
}

func TestShellProgressIsIndependentOfPythonAndCore(t *testing.T) {
	st, ctx := shellStore(t)
	const user = "shell-independent-test"
	for _, path := range []string{"python", "shell"} {
		if err := st.SelectLearningPath(ctx, user, path, "", "", ""); err != nil {
			t.Fatal(err)
		}
	}
	var err error
	first := courses.ShellUnitOrder[0]
	passShellUnit(t, ctx, st, user, first)
	if err = st.SelectLearningPath(ctx, user, "python", "", "", ""); err != nil {
		t.Fatal(err)
	}
	python, err := st.CourseProgressForUser(ctx, user, "python")
	if err != nil || len(python.Completed) != 0 || python.XP != 0 || python.Current != "python-001-hello" {
		t.Fatalf("Python was changed by Shell: %+v, %v", python, err)
	}
	if allowed, _ := st.CanAccessSubject(ctx, user, courses.ShellUnitOrder[1]); allowed {
		t.Fatal("a Shell task was accessible while Python was the active course")
	}
	subject, _ := st.SubjectBySlug(ctx, courses.ShellUnitOrder[1])
	if _, err = st.CreateSubmission(ctx, user, *subject, "shell-course", json.RawMessage(`{"solution.sh":"x"}`)); !errors.Is(err, ErrSubjectLocked) {
		t.Fatalf("submission for an inactive course: %v", err)
	}
	if err = st.SelectLearningPath(ctx, user, "shell", "", "", ""); err != nil {
		t.Fatal(err)
	}
	shell, err := st.CourseProgressForUser(ctx, user, "shell")
	if err != nil || len(shell.Completed) != 1 || shell.Current != courses.ShellUnitOrder[1] || shell.XP != 150 {
		t.Fatalf("Shell progress was lost on switching: %+v, %v", shell, err)
	}
	core, err := st.ProgressForUser(ctx, user)
	if err != nil || len(core.Completed) != 0 || core.XP != 0 {
		t.Fatalf("Shell changed Core progress: %+v, %v", core, err)
	}
}

func TestGatedShellUnitsStayVisibleButNeverUnlock(t *testing.T) {
	gated := courses.ShellUnitOrder[2]
	st, ctx := shellStore(t, gated)
	const user = "shell-gated-test"
	if err := st.SelectLearningPath(ctx, user, "shell", "", "", ""); err != nil {
		t.Fatal(err)
	}
	passShellUnit(t, ctx, st, user, courses.ShellUnitOrder[0])
	passShellUnit(t, ctx, st, user, courses.ShellUnitOrder[1])
	progress, err := st.CourseProgressForUser(ctx, user, "shell")
	if err != nil {
		t.Fatal(err)
	}
	if progress.Gated[gated] == "" || progress.Total != 75 || slices.Contains(progress.Unlocked, gated) {
		t.Fatalf("gated unit state: %+v", progress)
	}
	if progress.Current != courses.ShellUnitOrder[3] {
		t.Fatalf("the chain must skip the gated task; current = %q", progress.Current)
	}
	subject, err := st.SubjectBySlug(ctx, gated)
	if err != nil || !subject.Gated || subject.HasAutomatedTests {
		t.Fatalf("gated subject: %+v, %v", subject, err)
	}
	if _, err = st.CreateSubmission(ctx, user, *subject, "shell-course", json.RawMessage(`{"solution.sh":"x"}`)); !errors.Is(err, ErrCourseUnitGated) {
		t.Fatalf("gated submission: %v", err)
	}
	if allowed, _ := st.CanAccessSubject(ctx, user, gated); allowed {
		t.Fatal("a gated task was accessible")
	}

	// A task gated after a learner reached it stops being offered and the
	// learner is moved on rather than stranded.
	if err = st.SyncCourseCatalog(ctx, "shell", "shell-test", shellSeeds(gated, courses.ShellUnitOrder[3])); err != nil {
		t.Fatal(err)
	}
	progress, err = st.CourseProgressForUser(ctx, user, "shell")
	if err != nil || progress.Current != courses.ShellUnitOrder[4] || len(progress.Completed) != 2 {
		t.Fatalf("after gating the current task: %+v, %v", progress, err)
	}
	// Removing the gates restores the authored order for the same learner.
	if err = st.SyncCourseCatalog(ctx, "shell", "shell-test", shellSeeds()); err != nil {
		t.Fatal(err)
	}
	progress, err = st.CourseProgressForUser(ctx, user, "shell")
	if err != nil || len(progress.Gated) != 0 || progress.Total != 76 || len(progress.Completed) != 2 {
		t.Fatalf("after clearing the gates: %+v, %v", progress, err)
	}
}

func TestCatalogSyncPreservesExistingShellProgress(t *testing.T) {
	st, ctx := shellStore(t)
	const user = "shell-resync-test"
	if err := st.SelectLearningPath(ctx, user, "shell", "", "", ""); err != nil {
		t.Fatal(err)
	}
	passShellUnit(t, ctx, st, user, courses.ShellUnitOrder[0])
	for i := 0; i < 3; i++ {
		if err := st.SyncCourseCatalog(ctx, "shell", "shell-test", shellSeeds()); err != nil {
			t.Fatal(err)
		}
	}
	progress, err := st.CourseProgressForUser(ctx, user, "shell")
	if err != nil || len(progress.Completed) != 1 || progress.Current != courses.ShellUnitOrder[1] || progress.XP != 150 || len(progress.Unlocked) != 1 {
		t.Fatalf("restart changed progress: %+v, %v", progress, err)
	}
}

func TestSubmissionsCannotClaimUnknownCourses(t *testing.T) {
	st, ctx := shellStore(t)
	if err := st.EnsureProfile(ctx, "identity-test"); err != nil {
		t.Fatal(err)
	}
	_, err := st.pool.Exec(ctx, `INSERT INTO submissions(user_id,course_id,unit_slug,attempt_number,language,source_files,status) VALUES('identity-test','ruby','ruby-1',1,'ruby','{}','submitted')`)
	if err == nil {
		t.Fatal("a submission for an unknown course was stored")
	}
	if _, err = st.pool.Exec(ctx, `INSERT INTO user_enrolled_paths(user_id,path_id) VALUES('identity-test','ruby')`); err == nil {
		t.Fatal("an unknown course could be enrolled")
	}
}

func TestAuthoredCourseHelpers(t *testing.T) {
	for slug, want := range map[string]string{"python-001-hello": "python", "shell-001-where-am-i": "shell"} {
		course, ok := AuthoredCourseForSlug(slug)
		if !ok || course.ID != want || course.AuditXP != 150 {
			t.Errorf("%s -> %+v, %v", slug, course, ok)
		}
	}
	if _, ok := AuthoredCourseForSlug("hello"); ok {
		t.Error("a Core subject resolved as an authored course")
	}
	if IsAuthoredCourse("typescript") || !IsAuthoredCourse("shell") || !IsAuthoredCourse("python") {
		t.Error("authored course membership is wrong")
	}
	if CourseExecutionLanguage("shell") != "shell-course" || CourseExecutionLanguage("python") != "python" || CourseExecutionLanguage("typescript") != "typescript" {
		t.Error("execution language mapping changed")
	}
}
