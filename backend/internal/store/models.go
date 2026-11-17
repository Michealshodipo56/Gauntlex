package store

import "time"

type PhaseType string

const (
	PhasePiscine      PhaseType = "piscine"
	PhaseProjectPhase PhaseType = "project_phase"
	PhaseBranch       PhaseType = "branch"
)

type ProgressStatus string

const (
	StatusLocked          ProgressStatus = "locked"
	StatusCurrent         ProgressStatus = "current"
	StatusSubmitted       ProgressStatus = "submitted"
	StatusTesting         ProgressStatus = "testing"
	StatusTestFailed      ProgressStatus = "test_failed"
	StatusAwaitingAudit   ProgressStatus = "awaiting_audit"
	StatusAuditInProgress ProgressStatus = "audit_in_progress"
	StatusAuditFailed     ProgressStatus = "audit_failed"
	StatusPassed          ProgressStatus = "passed"
)

// Confidence carries through the curriculum map's confidence grading
// (see 01-CURRICULUM-MAP.md §7) so the admin tooling and, eventually, any
// user-facing surface can distinguish confirmed ordering from inference.
type Confidence string

const (
	ConfidenceConfirmed Confidence = "confirmed"
	ConfidenceHigh      Confidence = "high"
	ConfidenceMedium    Confidence = "medium"
	ConfidenceLow       Confidence = "low"
)

type Track struct {
	ID         string
	Name       string
	OrderIndex int
}

type Phase struct {
	ID         string
	TrackID    string
	Name       string
	OrderIndex int
	PhaseType  PhaseType
}

type Subject struct {
	ID                  string     `json:"id"`
	PhaseID             string     `json:"phaseId"`
	Slug                string     `json:"slug"`
	Title               string     `json:"title"`
	OrderIndex          int        `json:"orderIndex"`
	ReadmePath          string     `json:"readmePath"`
	AuditPath           string     `json:"auditPath"`
	HasAutomatedTests   bool       `json:"hasAutomatedTests"`
	Optional            bool       `json:"optional"`
	Confidence          Confidence `json:"confidence"`
	PrerequisiteSubjIDs []string   `json:"prerequisiteIds,omitempty"`
	// Gated course units are visible but cannot be unlocked or submitted.
	Gated      bool   `json:"gated,omitempty"`
	GateReason string `json:"gateReason,omitempty"`
}

type UserProgress struct {
	UserID    string
	SubjectID string
	Status    ProgressStatus
	Attempts  int
	UpdatedAt time.Time
}

type Attempt struct {
	ID          string
	UserID      string
	SubjectID   string
	SubmittedAt time.Time
	TestsPassed bool
	AuditPassed *bool // nil until the AI Auditor has run
}
