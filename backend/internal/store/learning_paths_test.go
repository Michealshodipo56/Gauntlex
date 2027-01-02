package store

import (
	"errors"
	"testing"
)

func TestValidLearningPath(t *testing.T) {
	if !ValidLearningPath("full-stack") {
		t.Fatal("Gauntlex Core must be available")
	}
	if !ValidLearningPath("typescript") {
		t.Fatal("TypeScript must be available")
	}
	if !ValidLearningPath("python") {
		t.Fatal("Python must be available")
	}
	for _, id := range []string{"", "javascript", "react", "go", "rust", "java", "html-css", "sql", "../full-stack", "unknown"} {
		if ValidLearningPath(id) {
			t.Errorf("unreleased curriculum accepted: %q", id)
		}
	}
}

func TestLearningPathSelectionAndProfile(t *testing.T) {
	st, ctx := integrationStore(t)
	const userID = "learning-path-test"
	initial, err := st.LearningPaths(ctx, userID)
	if err != nil || initial.ActivePath != "" {
		t.Fatalf("new learner: %+v, %v", initial, err)
	}
	if err = st.SelectLearningPath(ctx, userID, "full-stack", "Ada", "Lovelace", "ada_learning"); err != nil {
		t.Fatal(err)
	}
	if err = st.SelectLearningPath(ctx, userID, "full-stack", "", "", ""); err != nil {
		t.Fatal(err)
	}
	if err = st.SelectLearningPath(ctx, userID, "typescript", "", "", ""); err != nil {
		t.Fatal(err)
	}
	state, err := st.LearningPaths(ctx, userID)
	if err != nil || state.ActivePath != "typescript" || len(state.EnrolledPaths) != 2 {
		t.Fatalf("selected path: %+v, %v", state, err)
	}
	if err = st.SelectLearningPath(ctx, userID, "full-stack", "", "", ""); err != nil {
		t.Fatal(err)
	}
	state, err = st.LearningPaths(ctx, userID)
	if err != nil || state.ActivePath != "full-stack" || len(state.EnrolledPaths) != 2 {
		t.Fatalf("returned path: %+v, %v", state, err)
	}
	if err = st.SelectLearningPath(ctx, userID, "typescript", "", "", ""); err != nil {
		t.Fatal(err)
	}
	progress, err := st.CourseProgressForUser(ctx, userID, "typescript")
	if err != nil || progress.Total != 427 || progress.Current != "typescript-b1-1" {
		t.Fatalf("initial TypeScript progress: %+v, %v", progress, err)
	}
	if err = st.CompleteCourseUnit(ctx, userID, "typescript", "typescript-b1-1"); !errors.Is(err, ErrTypeScriptUnchecked) {
		t.Fatalf("unchecked TypeScript unit completed: %v", err)
	}
	if err = st.RecordCourseUnitCheck(ctx, userID, "typescript", "typescript-b1-1", true); err != nil {
		t.Fatal(err)
	}
	if err = st.CompleteCourseUnit(ctx, userID, "typescript", "typescript-b1-1"); err != nil {
		t.Fatal(err)
	}
	if err = st.CompleteCourseUnit(ctx, userID, "typescript", "typescript-b1-1"); err != nil {
		t.Fatalf("completion must be idempotent: %v", err)
	}
	progress, err = st.CourseProgressForUser(ctx, userID, "typescript")
	if err != nil || len(progress.Completed) != 1 || progress.Current != "typescript-b1-2" || progress.XP != 25 || progress.Attempts["typescript-b1-1"] != 1 {
		t.Fatalf("completed TypeScript unit: %+v, %v", progress, err)
	}
	profile, err := st.Profile(ctx, userID)
	if err != nil || profile.Username != "ada_learning" || profile.DisplayName != "Ada Lovelace" {
		t.Fatalf("profile: %+v, %v", profile, err)
	}
	if err = st.SelectLearningPath(ctx, userID, "python", "", "", ""); err != nil {
		t.Fatal(err)
	}
	pythonProgress, err := st.CourseProgressForUser(ctx, userID, "python")
	if err != nil || pythonProgress.Total != 409 || pythonProgress.Current != "python-001-hello" {
		t.Fatalf("initial Python progress: %+v, %v", pythonProgress, err)
	}
	if err = st.SelectLearningPath(ctx, userID, "full-stack", "", "", ""); err != nil {
		t.Fatal(err)
	}
	if err = st.CompleteCourseUnit(ctx, userID, "typescript", "typescript-b1-2"); !errors.Is(err, ErrCourseNotEnrolled) {
		t.Fatalf("inactive course completion returned %v", err)
	}
	if err = st.SelectLearningPath(ctx, "other-learner", "full-stack", "Other", "Learner", "ada_learning"); err == nil {
		t.Fatal("duplicate username accepted")
	}
	other, err := st.LearningPaths(ctx, "other-learner")
	if err != nil || other.ActivePath != "" {
		t.Fatalf("failed profile save must not select path: %+v, %v", other, err)
	}
}
