package store

import "testing"

func TestSubmissionTransitions(t *testing.T) {
	valid := [][2]SubmissionStatus{
		{SubmissionInProgress, SubmissionSubmitted},
		{SubmissionSubmitted, SubmissionTesting},
		{SubmissionTesting, SubmissionTestFailed},
		{SubmissionTesting, SubmissionAwaitingAudit},
		{SubmissionAwaitingAudit, SubmissionAuditInProgress},
		{SubmissionAuditInProgress, SubmissionAuditFailed},
		{SubmissionAuditInProgress, SubmissionPassed},
	}
	for _, transition := range valid {
		if err := ValidateSubmissionTransition(transition[0], transition[1]); err != nil {
			t.Fatalf("expected %s -> %s to be valid: %v", transition[0], transition[1], err)
		}
	}
	invalid := [][2]SubmissionStatus{
		{SubmissionInProgress, SubmissionAwaitingAudit},
		{SubmissionTestFailed, SubmissionPassed},
		{SubmissionAwaitingAudit, SubmissionPassed},
		{SubmissionAuditFailed, SubmissionPassed},
		{SubmissionPassed, SubmissionPassed},
	}
	for _, transition := range invalid {
		if err := ValidateSubmissionTransition(transition[0], transition[1]); err == nil {
			t.Fatalf("expected %s -> %s to be rejected", transition[0], transition[1])
		}
	}
}
