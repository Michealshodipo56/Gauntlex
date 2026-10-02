package store

import "fmt"

type SubmissionStatus string

const (
	SubmissionInProgress      SubmissionStatus = "in_progress"
	SubmissionSubmitted       SubmissionStatus = "submitted"
	SubmissionTesting         SubmissionStatus = "testing"
	SubmissionTestFailed      SubmissionStatus = "test_failed"
	SubmissionAwaitingAudit   SubmissionStatus = "awaiting_audit"
	SubmissionAuditInProgress SubmissionStatus = "audit_in_progress"
	SubmissionAuditFailed     SubmissionStatus = "audit_failed"
	SubmissionPassed          SubmissionStatus = "passed"
)

var submissionTransitions = map[SubmissionStatus]map[SubmissionStatus]bool{
	SubmissionInProgress:      {SubmissionSubmitted: true},
	SubmissionSubmitted:       {SubmissionTesting: true},
	SubmissionTesting:         {SubmissionTestFailed: true, SubmissionAwaitingAudit: true},
	SubmissionAwaitingAudit:   {SubmissionAuditInProgress: true},
	SubmissionAuditInProgress: {SubmissionAuditFailed: true, SubmissionPassed: true},
}

func ValidateSubmissionTransition(from, to SubmissionStatus) error {
	if !submissionTransitions[from][to] {
		return fmt.Errorf("invalid submission transition %s -> %s", from, to)
	}
	return nil
}
