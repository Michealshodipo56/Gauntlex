package store

import (
	"encoding/json"
	"errors"
	"os"
	"testing"
)

func TestPythonCompletionRequiresFormalTestsAndAudit(t *testing.T) {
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
	if err := st.CompleteCourseUnit(ctx, user, "python", first); !errors.Is(err, ErrCourseUnitUnchecked) {
		t.Fatalf("informal checks bypassed audit: %v", err)
	}
	coreBefore, err := st.ProgressForUser(ctx, user)
	if err != nil {
		t.Fatal(err)
	}
	subject, err := st.SubjectBySlug(ctx, first)
	if err != nil {
		t.Fatal(err)
	}
	newAttempt := func(passed bool) *Submission {
		t.Helper()
		submission, err := st.CreateSubmission(ctx, user, *subject, "python", json.RawMessage(`{"main.py":"# learner source"}`))
		if err != nil {
			t.Fatal(err)
		}
		if err = st.TransitionSubmission(ctx, user, submission.ID, SubmissionSubmitted, SubmissionTesting); err != nil {
			t.Fatal(err)
		}
		if err = st.RecordFormalResult(ctx, user, *submission, passed, 0, false, 1, "Formal result", json.RawMessage(`{}`)); err != nil {
			t.Fatal(err)
		}
		return submission
	}
	newAttempt(false)
	submission := newAttempt(true)
	if _, err := st.CreateSubmission(ctx, user, *subject, "python", json.RawMessage(`{"main.py":"# second attempt"}`)); !errors.Is(err, ErrSubjectLocked) {
		t.Fatalf("duplicate pending submission: %v", err)
	}
	questions := []AuditQuestion{{ID: "q1", Prompt: "Explain the behavior of your program."}, {ID: "q2", Prompt: "How did you verify the output?"}, {ID: "q3", Prompt: "Why did you choose these Python operations?"}}
	session, err := st.CreateAuditSession(ctx, user, *submission, questions)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = st.AuditSessionForUser(ctx, "another-user", session.ID); !errors.Is(err, ErrAuditNotFound) {
		t.Fatalf("audit ownership: %v", err)
	}
	if _, err = st.SubmissionForUser(ctx, "another-user", submission.ID); !errors.Is(err, ErrSubmissionNotFound) {
		t.Fatalf("submission ownership: %v", err)
	}
	loaded, loadedSubject, _, err := st.SubmissionAuditContext(ctx, user, session.ID)
	if err != nil || loaded.CourseID != "python" || loadedSubject.Slug != first {
		t.Fatalf("reload audit: %+v, %v", loaded, err)
	}
	pending, err := st.CourseProgressForUser(ctx, user, "python")
	if err != nil || len(pending.Submitted) != 1 || pending.Submissions[first].AuditID != session.ID || pending.XP != 0 || pending.Current != first {
		t.Fatalf("pending audit progress: %+v, %v", pending, err)
	}
	if _, err = st.SaveAuditAnswer(ctx, user, session.ID, AuditAnswer{QuestionID: "q1", Answer: "An incorrect explanation", Passed: false}, true, false, "Try again"); err != nil {
		t.Fatal(err)
	}
	failed, err := st.CourseProgressForUser(ctx, user, "python")
	if err != nil || len(failed.Completed) != 0 || failed.Current != first || failed.XP != 0 {
		t.Fatalf("failed audit unlocked progress: %+v, %v", failed, err)
	}
	submission = newAttempt(true)
	session, err = st.CreateAuditSession(ctx, user, *submission, questions)
	if err != nil {
		t.Fatal(err)
	}
	for i, q := range questions {
		if _, err = st.SaveAuditAnswer(ctx, user, session.ID, AuditAnswer{QuestionID: q.ID, Answer: "A technical explanation from the learner", Passed: true}, i == len(questions)-1, true, "Correct reasoning"); err != nil {
			t.Fatal(err)
		}
		if i < len(questions)-1 {
			inProgress, _ := st.CourseProgressForUser(ctx, user, "python")
			if len(inProgress.Completed) != 0 {
				t.Fatal("partial audit unlocked task")
			}
		}
	}
	// Repeating a completed answer is idempotent and cannot award XP twice.
	if _, err = st.SaveAuditAnswer(ctx, user, session.ID, AuditAnswer{QuestionID: "q3", Passed: true}, true, true, "Correct"); err != nil {
		t.Fatal(err)
	}
	if err := st.CompleteCourseUnit(ctx, user, "python", first); err != nil {
		t.Fatal(err)
	}
	progress, err := st.CourseProgressForUser(ctx, user, "python")
	if err != nil || len(progress.Completed) != 1 || len(progress.AuditPassed) != 1 || progress.Current != "python-002-displaynumber" || progress.XP != 150 {
		t.Fatalf("progress after completion: %+v, %v", progress, err)
	}
	coreAfter, err := st.ProgressForUser(ctx, user)
	if err != nil || coreAfter.Current != coreBefore.Current || len(coreAfter.Completed) != len(coreBefore.Completed) || coreAfter.XP != coreBefore.XP {
		t.Fatalf("Python changed Core progress: %+v, %v", coreAfter, err)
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
