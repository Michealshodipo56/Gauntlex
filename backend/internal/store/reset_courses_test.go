package store

import "testing"

func TestResetClearsFocusedCourseProgressAndPreservesEnrollments(t *testing.T) {
	st, ctx := integrationStore(t)
	const user = "reset-focused-learner"
	const first = "typescript-b1-1"
	if err := st.SelectLearningPath(ctx, user, "typescript", "", "", ""); err != nil {
		t.Fatal(err)
	}
	if err := st.RecordCourseUnitCheck(ctx, user, "typescript", first, true); err != nil {
		t.Fatal(err)
	}
	if err := st.CompleteCourseUnit(ctx, user, "typescript", first); err != nil {
		t.Fatal(err)
	}
	if err := st.SelectLearningPath(ctx, user, "python", "", "", ""); err != nil {
		t.Fatal(err)
	}
	note, err := st.SaveNote(ctx, user, Note{Title: "Kept note", Content: "Keep this", Folder: "General"})
	if err != nil {
		t.Fatal(err)
	}
	if err = st.ResetUserProgress(ctx, user); err != nil {
		t.Fatal(err)
	}
	for course, unit := range map[string]string{"typescript": first, "python": "python-001-hello"} {
		p, err := st.CourseProgressForUser(ctx, user, course)
		if err != nil || len(p.Completed) != 0 || p.XP != 0 || p.Attempts[unit] != 0 || p.Current != unit {
			t.Fatalf("reset %s progress=%+v err=%v", course, p, err)
		}
	}
	paths, err := st.LearningPaths(ctx, user)
	if err != nil || paths.ActivePath != "python" || len(paths.EnrolledPaths) != 2 {
		t.Fatalf("paths=%+v err=%v", paths, err)
	}
	notes, err := st.Notes(ctx, user)
	if err != nil || len(notes) != 1 || notes[0].ID != note.ID {
		t.Fatalf("notes=%+v err=%v", notes, err)
	}
}
