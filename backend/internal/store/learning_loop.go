package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

var (
	ErrSubjectNotFound    = errors.New("subject not found")
	ErrSubjectLocked      = errors.New("subject is locked")
	ErrSubmissionNotFound = errors.New("submission not found")
	ErrAuditNotFound      = errors.New("audit session not found")
)

type Submission struct {
	CourseID        string           `json:"courseId,omitempty"`
	ID              string           `json:"id"`
	UserID          string           `json:"-"`
	SubjectID       string           `json:"-"`
	SubjectSlug     string           `json:"subjectSlug"`
	AttemptNumber   int              `json:"attemptNumber"`
	Language        string           `json:"language"`
	SourceFiles     json.RawMessage  `json:"-"`
	Status          SubmissionStatus `json:"status"`
	LearnerFeedback string           `json:"learnerFeedback"`
	CreatedAt       time.Time        `json:"createdAt"`
	UpdatedAt       time.Time        `json:"updatedAt"`
}

type AuditQuestion struct {
	ID     string `json:"id"`
	Prompt string `json:"prompt"`
}
type AuditAnswer struct {
	QuestionID string `json:"questionId"`
	Answer     string `json:"answer"`
	Passed     bool   `json:"passed"`
	Feedback   string `json:"feedback"`
}
type AuditSession struct {
	ID           string          `json:"id"`
	SubmissionID string          `json:"submissionId"`
	Status       string          `json:"status"`
	Questions    []AuditQuestion `json:"questions"`
	Answers      []AuditAnswer   `json:"answers,omitempty"`
	Feedback     string          `json:"feedback,omitempty"`
	Passed       *bool           `json:"passed,omitempty"`
}

func (s *Store) SubjectBySlug(ctx context.Context, slug string) (*Subject, error) {
	if _, ok := AuthoredCourseForSlug(slug); ok {
		return s.AuthoredSubject(ctx, slug)
	}
	var subject Subject
	err := s.pool.QueryRow(ctx, `SELECT id,phase_id,slug,title,order_index,readme_path,COALESCE(audit_path,''),has_automated_tests,optional,confidence FROM subjects WHERE slug=$1`, slug).
		Scan(&subject.ID, &subject.PhaseID, &subject.Slug, &subject.Title, &subject.OrderIndex, &subject.ReadmePath, &subject.AuditPath, &subject.HasAutomatedTests, &subject.Optional, &subject.Confidence)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrSubjectNotFound
	}
	return &subject, err
}

func (s *Store) CanAccessSubject(ctx context.Context, userID, subjectID string) (bool, error) {
	if _, ok := AuthoredCourseForSlug(subjectID); ok {
		return s.CanAccessAuthored(ctx, userID, subjectID)
	}
	if err := s.EnsureUserInitialized(ctx, userID); err != nil {
		return false, err
	}
	var allowed bool
	err := s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM subjects s LEFT JOIN user_progress up ON up.subject_id=s.id AND up.user_id=$1 WHERE s.id=$2 AND (s.optional=true OR (s.has_automated_tests=true AND up.status<>'locked')))`, userID, subjectID).Scan(&allowed)
	return allowed, err
}

func (s *Store) CreateSubmission(ctx context.Context, userID string, subject Subject, language string, files json.RawMessage) (*Submission, error) {
	if _, ok := AuthoredCourseForSlug(subject.Slug); ok {
		return s.CreateAuthoredSubmission(ctx, userID, subject, files)
	}
	if err := s.EnsureProfile(ctx, userID); err != nil {
		return nil, err
	}
	if err := s.EnsureUserInitialized(ctx, userID); err != nil {
		return nil, err
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var progressStatus ProgressStatus
	if err = tx.QueryRow(ctx, `SELECT status FROM user_progress WHERE user_id=$1 AND subject_id=$2 FOR UPDATE`, userID, subject.ID).Scan(&progressStatus); err != nil {
		return nil, ErrSubjectLocked
	}
	if progressStatus == StatusPassed {
		return nil, fmt.Errorf("task already passed")
	}
	if progressStatus != StatusCurrent && progressStatus != StatusTestFailed && progressStatus != StatusAuditFailed {
		return nil, ErrSubjectLocked
	}
	var attemptNumber int
	if err = tx.QueryRow(ctx, `SELECT COALESCE(max(attempt_number),0)+1 FROM submissions WHERE user_id=$1 AND subject_id=$2`, userID, subject.ID).Scan(&attemptNumber); err != nil {
		return nil, err
	}
	var submission Submission
	err = tx.QueryRow(ctx, `INSERT INTO submissions(user_id,subject_id,attempt_number,language,source_files,status) VALUES($1,$2,$3,$4,$5,'in_progress') RETURNING id,status,created_at,updated_at`, userID, subject.ID, attemptNumber, language, files).
		Scan(&submission.ID, &submission.Status, &submission.CreatedAt, &submission.UpdatedAt)
	if err != nil {
		return nil, err
	}
	if err = ValidateSubmissionTransition(SubmissionInProgress, SubmissionSubmitted); err != nil {
		return nil, err
	}
	if _, err = tx.Exec(ctx, `UPDATE submissions SET status='submitted',updated_at=now() WHERE id=$1 AND status='in_progress'`, submission.ID); err != nil {
		return nil, err
	}
	submission.Status = SubmissionSubmitted
	if _, err = tx.Exec(ctx, `UPDATE user_progress SET status='submitted',attempts=attempts+1,updated_at=now() WHERE user_id=$1 AND subject_id=$2`, userID, subject.ID); err != nil {
		return nil, err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO learning_events(user_id,event_type,subject_id,submission_id,event_key) VALUES($1,'submission_created',$2,$3,$4) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, subject.ID, submission.ID, "submission-"+submission.ID); err != nil {
		return nil, err
	}
	if err = tx.Commit(ctx); err != nil {
		return nil, err
	}
	submission.UserID = userID
	submission.SubjectID = subject.ID
	submission.SubjectSlug = subject.Slug
	submission.AttemptNumber = attemptNumber
	submission.Language = language
	submission.SourceFiles = files
	return &submission, nil
}

func (s *Store) TransitionSubmission(ctx context.Context, userID, id string, from, to SubmissionStatus) error {
	if err := ValidateSubmissionTransition(from, to); err != nil {
		return err
	}
	tag, err := s.pool.Exec(ctx, `UPDATE submissions SET status=$4,updated_at=now() WHERE id=$1 AND user_id=$2 AND status=$3`, id, userID, from, to)
	if err != nil {
		return err
	}
	if tag.RowsAffected() != 1 {
		return fmt.Errorf("submission state changed or does not exist")
	}
	return nil
}

func (s *Store) SubmissionForUser(ctx context.Context, userID, id string) (*Submission, error) {
	var submission Submission
	err := s.pool.QueryRow(ctx, `SELECT su.id,su.user_id,COALESCE(su.subject_id::text,''),COALESCE(sub.slug,su.unit_slug),COALESCE(su.course_id,''),su.attempt_number,su.language,su.source_files,su.status,su.learner_feedback,su.created_at,su.updated_at FROM submissions su LEFT JOIN subjects sub ON sub.id=su.subject_id WHERE su.id=$1 AND su.user_id=$2`, id, userID).
		Scan(&submission.ID, &submission.UserID, &submission.SubjectID, &submission.SubjectSlug, &submission.CourseID, &submission.AttemptNumber, &submission.Language, &submission.SourceFiles, &submission.Status, &submission.LearnerFeedback, &submission.CreatedAt, &submission.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrSubmissionNotFound
	}
	return &submission, err
}

// RecoverStaleEvaluation releases a durable attempt after its worker was
// interrupted (for example, an API restart). A live evaluation has a 45s
// deadline; the longer lease prevents a retry from running it twice.
func (s *Store) RecoverStaleEvaluation(ctx context.Context, userID, slug string) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var id, subjectID, courseID string
	err = tx.QueryRow(ctx, `SELECT su.id,COALESCE(su.subject_id::text,''),COALESCE(su.course_id,'')
	 FROM submissions su LEFT JOIN subjects subject ON subject.id=su.subject_id
	 WHERE su.user_id=$1 AND COALESCE(subject.slug,su.unit_slug)=$2
	 AND su.status IN ('submitted','testing') AND su.updated_at < now()-interval '90 seconds'
	 ORDER BY su.attempt_number DESC LIMIT 1 FOR UPDATE OF su`, userID, slug).Scan(&id, &subjectID, &courseID)
	if errors.Is(err, pgx.ErrNoRows) {
		return tx.Commit(ctx)
	}
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `UPDATE submissions SET status='test_failed',learner_feedback='The evaluation was interrupted. Submit again to retry.',updated_at=now() WHERE id=$1 AND status IN ('submitted','testing')`, id); err != nil {
		return err
	}
	if courseID == "" {
		if _, err = tx.Exec(ctx, `UPDATE user_progress SET status='test_failed',updated_at=now() WHERE user_id=$1 AND subject_id=$2 AND status IN ('submitted','testing')`, userID, subjectID); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (s *Store) PendingSubmissionForUser(ctx context.Context, userID, slug string) (*Submission, error) {
	var id string
	err := s.pool.QueryRow(ctx, `SELECT su.id FROM submissions su LEFT JOIN subjects subject ON subject.id=su.subject_id
	 WHERE su.user_id=$1 AND COALESCE(subject.slug,su.unit_slug)=$2
	 AND su.status IN ('submitted','testing','awaiting_audit','audit_in_progress')
	 ORDER BY su.attempt_number DESC LIMIT 1`, userID, slug).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return s.SubmissionForUser(ctx, userID, id)
}

func (s *Store) AuditForSubmission(ctx context.Context, userID, submissionID string) (*AuditSession, error) {
	var id string
	err := s.pool.QueryRow(ctx, `SELECT id FROM audit_sessions WHERE submission_id=$1 AND user_id=$2`, submissionID, userID).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrAuditNotFound
	}
	if err != nil {
		return nil, err
	}
	return s.AuditSessionForUser(ctx, userID, id)
}

func (s *Store) AttemptsForSubject(ctx context.Context, userID, subjectID string) int {
	if course, ok := AuthoredCourseForSlug(subjectID); ok {
		var count int
		_ = s.pool.QueryRow(ctx, `SELECT attempts FROM user_course_progress WHERE user_id=$1 AND course_id=$2 AND unit_slug=$3`, userID, course.ID, subjectID).Scan(&count)
		return count
	}
	var attempts int
	_ = s.pool.QueryRow(ctx, `SELECT COALESCE(attempts,0)+COALESCE(failed_audits,0) FROM user_progress WHERE user_id=$1 AND subject_id=$2`, userID, subjectID).Scan(&attempts)
	return attempts
}

func (s *Store) RecordFormalResult(ctx context.Context, userID string, submission Submission, passed bool, exitCode int, timedOut bool, durationMS int64, learnerFeedback string, internal json.RawMessage) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	next := SubmissionTestFailed
	if passed {
		next = SubmissionAwaitingAudit
	}
	if err = ValidateSubmissionTransition(SubmissionTesting, next); err != nil {
		return err
	}
	tag, err := tx.Exec(ctx, `UPDATE submissions SET status=$4,stdout='',stderr='',exit_code=$5,duration_ms=$6,learner_feedback=$7,internal_result=$8,updated_at=now() WHERE id=$1 AND user_id=$2 AND status=$3`, submission.ID, userID, SubmissionTesting, next, exitCode, durationMS, learnerFeedback, internal)
	if err != nil || tag.RowsAffected() != 1 {
		if err != nil {
			return err
		}
		return fmt.Errorf("submission is not testing")
	}
	if _, err = tx.Exec(ctx, `INSERT INTO test_results(submission_id,passed,exit_code,timed_out,duration_ms,learner_feedback,internal_result) VALUES($1,$2,$3,$4,$5,$6,$7)`, submission.ID, passed, exitCode, timedOut, durationMS, learnerFeedback, internal); err != nil {
		return err
	}
	if IsAuthoredCourse(submission.CourseID) {
		return tx.Commit(ctx)
	}
	progress := StatusTestFailed
	if passed {
		progress = StatusAwaitingAudit
	}
	if _, err = tx.Exec(ctx, `UPDATE user_progress SET status=$3,updated_at=now() WHERE user_id=$1 AND subject_id=$2`, userID, submission.SubjectID, progress); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) CreateAuditSession(ctx context.Context, userID string, submission Submission, questions []AuditQuestion) (*AuditSession, error) {
	encoded, _ := json.Marshal(questions)
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var session AuditSession
	err = tx.QueryRow(ctx, `INSERT INTO audit_sessions(submission_id,user_id,questions,status) VALUES($1,$2,$3,'pending') ON CONFLICT(submission_id) DO UPDATE SET updated_at=now() RETURNING id,submission_id,status`, submission.ID, userID, encoded).Scan(&session.ID, &session.SubmissionID, &session.Status)
	if err != nil {
		return nil, err
	}
	session.Questions = questions
	if err = tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &session, nil
}

func (s *Store) AuditSessionForUser(ctx context.Context, userID, id string) (*AuditSession, error) {
	var session AuditSession
	var q, a json.RawMessage
	err := s.pool.QueryRow(ctx, `SELECT id,submission_id,status,questions,answers,feedback,passed FROM audit_sessions WHERE id=$1 AND user_id=$2`, id, userID).Scan(&session.ID, &session.SubmissionID, &session.Status, &q, &a, &session.Feedback, &session.Passed)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrAuditNotFound
	}
	if err != nil {
		return nil, err
	}
	_ = json.Unmarshal(q, &session.Questions)
	_ = json.Unmarshal(a, &session.Answers)
	return &session, nil
}

func (s *Store) SubmissionAuditContext(ctx context.Context, userID, sessionID string) (*Submission, *Subject, *AuditSession, error) {
	session, err := s.AuditSessionForUser(ctx, userID, sessionID)
	if err != nil {
		return nil, nil, nil, err
	}
	submission, err := s.SubmissionForUser(ctx, userID, session.SubmissionID)
	if err != nil {
		return nil, nil, nil, err
	}
	subject, err := s.SubjectBySlug(ctx, submission.SubjectSlug)
	if err != nil {
		return nil, nil, nil, err
	}
	return submission, subject, session, nil
}

func (s *Store) SaveAuditAnswer(ctx context.Context, userID, sessionID string, answer AuditAnswer, final bool, overallPassed bool, feedback string) (*AuditSession, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var submissionID, subjectID, status string
	var answersJSON json.RawMessage
	err = tx.QueryRow(ctx, `SELECT a.submission_id,COALESCE(s.subject_id::text,''),a.status,a.answers FROM audit_sessions a JOIN submissions s ON s.id=a.submission_id WHERE a.id=$1 AND a.user_id=$2 FOR UPDATE`, sessionID, userID).Scan(&submissionID, &subjectID, &status, &answersJSON)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrAuditNotFound
	}
	if err != nil {
		return nil, err
	}
	if status == "passed" || status == "failed" {
		tx.Rollback(ctx)
		return s.AuditSessionForUser(ctx, userID, sessionID)
	}
	var answers []AuditAnswer
	_ = json.Unmarshal(answersJSON, &answers)
	for _, existing := range answers {
		if existing.QuestionID == answer.QuestionID {
			return nil, fmt.Errorf("question already answered")
		}
	}
	answers = append(answers, answer)
	encoded, _ := json.Marshal(answers)
	newStatus := "in_progress"
	var passed any = nil
	var completed any = nil
	if final {
		if overallPassed {
			newStatus = "passed"
		} else {
			newStatus = "failed"
		}
		passed = overallPassed
		completed = time.Now()
	}
	_, err = tx.Exec(ctx, `UPDATE audit_sessions SET status=$3,answers=$4,evaluations=$4,feedback=$5,passed=$6,completed_at=$7,updated_at=now() WHERE id=$1 AND user_id=$2`, sessionID, userID, newStatus, encoded, feedback, passed, completed)
	if err != nil {
		return nil, err
	}
	_, _ = tx.Exec(ctx, `UPDATE submissions SET status='audit_in_progress',updated_at=now() WHERE id=$1 AND status='awaiting_audit'`, submissionID)
	if subjectID != "" {
		_, _ = tx.Exec(ctx, `UPDATE user_progress SET status='audit_in_progress',updated_at=now() WHERE user_id=$1 AND subject_id=$2 AND status='awaiting_audit'`, userID, subjectID)
	}
	if final {
		if err = completeAuditTx(ctx, tx, userID, sessionID, submissionID, subjectID, overallPassed, feedback); err != nil {
			return nil, err
		}
	}
	if err = tx.Commit(ctx); err != nil {
		return nil, err
	}
	return s.AuditSessionForUser(ctx, userID, sessionID)
}

func completeAuditTx(ctx context.Context, tx pgx.Tx, userID, sessionID, submissionID, subjectID string, passed bool, feedback string) error {
	if subjectID == "" {
		return completeAuthoredAuditTx(ctx, tx, userID, submissionID, passed, feedback)
	}
	status := SubmissionAuditFailed
	progress := StatusAuditFailed
	if passed {
		status = SubmissionPassed
		progress = StatusPassed
	}
	if err := ValidateSubmissionTransition(SubmissionAuditInProgress, status); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE submissions SET status=$3,learner_feedback=$4,updated_at=now() WHERE id=$1 AND user_id=$2 AND status='audit_in_progress'`, submissionID, userID, status, feedback); err != nil {
		return err
	}
	if !passed {
		_, err := tx.Exec(ctx, `UPDATE user_progress SET status=$3,failed_audits=failed_audits+1,updated_at=now() WHERE user_id=$1 AND subject_id=$2`, userID, subjectID, progress)
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE user_progress SET status='passed',passed_at=COALESCE(passed_at,now()),updated_at=now() WHERE user_id=$1 AND subject_id=$2`, userID, subjectID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO xp_events(user_id,source,source_id,amount) VALUES($1,'task',$2,150) ON CONFLICT(user_id,source,source_id) DO NOTHING`, userID, subjectID); err != nil {
		return err
	}
	var slug, title string
	if err := tx.QueryRow(ctx, `SELECT slug,title FROM subjects WHERE id=$1`, subjectID).Scan(&slug, &title); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO learning_events(user_id,event_type,subject_id,submission_id,event_key) VALUES($1,'task_passed',$2,$3,$4) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, subjectID, submissionID, "task-passed-"+subjectID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) VALUES($1,'progress','Task passed',$3,'/tasks/'||$2,$4) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, slug, "You passed "+title+" and earned 150 XP.", "task-passed-"+subjectID); err != nil {
		return err
	}
	var nextID, nextSlug, nextTitle string
	err := tx.QueryRow(ctx, `WITH current_order AS (SELECT t.order_index ti,p.order_index pi,s.order_index si FROM subjects s JOIN phases p ON p.id=s.phase_id JOIN tracks t ON t.id=p.track_id WHERE s.id=$2) SELECT s.id,s.slug,s.title FROM subjects s JOIN phases p ON p.id=s.phase_id JOIN tracks t ON t.id=p.track_id,current_order c WHERE s.optional=false AND s.has_automated_tests=true AND (t.order_index,p.order_index,s.order_index)>(c.ti,c.pi,c.si) AND NOT EXISTS(SELECT 1 FROM subject_prerequisites sp JOIN subjects prerequisite ON prerequisite.id=sp.prerequisite_id LEFT JOIN user_progress up ON up.subject_id=sp.prerequisite_id AND up.user_id=$1 WHERE sp.subject_id=s.id AND prerequisite.optional=false AND prerequisite.has_automated_tests=true AND COALESCE(up.status,'locked')<>'passed') ORDER BY t.order_index,p.order_index,s.order_index LIMIT 1`, userID, subjectID).Scan(&nextID, &nextSlug, &nextTitle)
	if err == nil {
		if _, err = tx.Exec(ctx, `INSERT INTO user_progress(user_id,subject_id,status,unlocked_at) VALUES($1,$2,'current',now()) ON CONFLICT(user_id,subject_id) DO UPDATE SET status=CASE WHEN user_progress.status='passed' THEN user_progress.status ELSE 'current' END,unlocked_at=COALESCE(user_progress.unlocked_at,now()),updated_at=now()`, userID, nextID); err != nil {
			return err
		}
		_, _ = tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) VALUES($1,'progress','Next task unlocked',$3,'/tasks/'||$2,$4) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, nextSlug, nextTitle+" is ready.", "task-unlocked-"+nextID)
		_, _ = tx.Exec(ctx, `INSERT INTO learning_events(user_id,event_type,subject_id,event_key) VALUES($1,'task_unlocked',$2,$3) ON CONFLICT(user_id,event_key) DO NOTHING`, userID, nextID, "task-unlocked-"+nextID)
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	var count int
	if err = tx.QueryRow(ctx, `SELECT count(*) FROM user_progress WHERE user_id=$1 AND status='passed'`, userID).Scan(&count); err != nil {
		return err
	}
	for _, a := range []struct {
		id        string
		threshold int
	}{{"first-task", 1}, {"five-tasks", 5}, {"first-audit", 1}} {
		if count >= a.threshold {
			tag, e := tx.Exec(ctx, `INSERT INTO user_achievements(user_id,achievement_id,source_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, userID, a.id, submissionID)
			if e != nil {
				return e
			}
			if tag.RowsAffected() == 1 {
				_, _ = tx.Exec(ctx, `INSERT INTO notifications(user_id,category,title,message,href,event_key) SELECT $1,'progress','Achievement earned',title||': '||description,'/progress','achievement-'||id FROM achievements WHERE id=$2 ON CONFLICT(user_id,event_key) DO NOTHING`, userID, a.id)
			}
		}
	}
	return nil
}
