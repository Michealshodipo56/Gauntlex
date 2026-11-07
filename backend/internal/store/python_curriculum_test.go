package store

import (
	"errors"
	"os"
	"testing"
)

func TestPythonCompletionRequiresPassingChecks(t *testing.T) {
	st, ctx := integrationStore(t)
	const user = "python-checks-test"
	if err := st.SelectLearningPath(ctx, user, "python", "", "", ""); err != nil {
		t.Fatal(err)
	}
	const first = "python-001-hello"
	if err := st.CompleteCourseUnit(ctx, user, "python", first); !errors.Is(err, ErrCourseUnitUnchecked) {
		t.Fatalf("unchecked completion: %v", err)
	}
	if err := st.RecordCourseUnitCheck(ctx, user, "python", first, false); err != nil {
		t.Fatal(err)
	}
	if err := st.CompleteCourseUnit(ctx, user, "python", first); !errors.Is(err, ErrCourseUnitUnchecked) {
		t.Fatalf("failed check completed: %v", err)
	}
	if err := st.RecordCourseUnitCheck(ctx, user, "python", "python-002-displaynumber", true); !errors.Is(err, ErrCourseUnitLocked) {
		t.Fatalf("locked check accepted: %v", err)
	}
	if err := st.RecordCourseUnitCheck(ctx, user, "python", first, true); err != nil {
		t.Fatal(err)
	}
	if err := st.CompleteCourseUnit(ctx, user, "python", first); err != nil {
		t.Fatal(err)
	}
	if err := st.CompleteCourseUnit(ctx, user, "python", first); err != nil {
		t.Fatal(err)
	}
	progress, err := st.CourseProgressForUser(ctx, user, "python")
	if err != nil || len(progress.Completed) != 1 || progress.Current != "python-002-displaynumber" || progress.XP != 25 {
		t.Fatalf("progress after completion: %+v, %v", progress, err)
	}
}

func TestPythonReplacementArchivesLegacyProgress(t *testing.T) {
	st, ctx := integrationStore(t)
	const user = "python-legacy-progress-test"
	if err := st.SelectLearningPath(ctx, user, "python", "", "", ""); err != nil {
		t.Fatal(err)
	}
	_, err := st.pool.Exec(ctx, `DELETE FROM course_units WHERE course_id='python';
INSERT INTO course_units(course_id,slug,source_id,title,module_number,order_index,source_kind) VALUES('python','python-legacy','P1.1','Legacy task',1,1,'local');`)
	if err != nil {
		t.Fatal(err)
	}
	_, err = st.pool.Exec(ctx, `INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,completed_at) VALUES($1,'python','python-legacy','completed',now())`, user)
	if err != nil {
		t.Fatal(err)
	}
	_, err = st.pool.Exec(ctx, `INSERT INTO xp_events(user_id,source,source_id,amount) VALUES($1,'course-unit','python:python-legacy',25)`, user)
	if err != nil {
		t.Fatal(err)
	}
	migration, err := os.ReadFile("../../migrations/0011_python_authored_curriculum.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := st.pool.Exec(ctx, string(migration)); err != nil {
		t.Fatal(err)
	}
	var status string
	if err := st.pool.QueryRow(ctx, `SELECT snapshot->>'status' FROM archived_course_progress WHERE user_id=$1 AND unit_slug='python-legacy'`, user).Scan(&status); err != nil || status != "completed" {
		t.Fatalf("legacy completion was not archived: %q, %v", status, err)
	}
	progress, err := st.CourseProgressForUser(ctx, user, "python")
	if err != nil || progress.Total != 409 || len(progress.Completed) != 0 || progress.Current != "python-001-hello" || progress.XP != 0 {
		t.Fatalf("new curriculum progress: %+v, %v", progress, err)
	}
	var typeScriptCount int
	if err := st.pool.QueryRow(ctx, `SELECT count(*) FROM course_units WHERE course_id='typescript'`).Scan(&typeScriptCount); err != nil || typeScriptCount != 427 {
		t.Fatalf("TypeScript catalog changed: %d, %v", typeScriptCount, err)
	}
}
