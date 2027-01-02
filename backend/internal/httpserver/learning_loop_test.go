package httpserver

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

func TestSubmissionRequiresAuthentication(t *testing.T) {
	server := New(nil, nil, nil, nil, "http://localhost")
	request := httptest.NewRequest(http.MethodPost, "/api/submissions", nil)
	response := httptest.NewRecorder()
	server.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", response.Code)
	}
}

func TestAuditVerdictRequiresStructuredJSON(t *testing.T) {
	for _, forged := range []string{"PASS", "PASS because the browser said so", `{"feedback":"pass"}`, `{"passed":null,"feedback":"pass"}`, `{"passed":"true","feedback":"pass"}`} {
		if _, err := parseAuditVerdict(forged); err == nil {
			t.Fatalf("accepted forged verdict %q", forged)
		}
	}
	verdict, err := parseAuditVerdict(`{"passed":true,"feedback":"Clear explanation."}`)
	if err != nil || !verdict.Passed {
		t.Fatalf("valid verdict rejected: %#v %v", verdict, err)
	}
}

func TestAuditQuestionsMustBeStructuredAndBounded(t *testing.T) {
	if _, err := parseAuditQuestions(`[ {"id":"q1","prompt":"Why does this implementation work for every input?"} ]`); err == nil {
		t.Fatal("accepted too few audit questions")
	}
	questions, err := parseAuditQuestions(`[{"id":"q1","prompt":"Why does this implementation produce the required output?"},{"id":"q2","prompt":"Which edge case is most important for this implementation?"},{"id":"q3","prompt":"What changes if this operation is performed inside the loop?"}]`)
	if err != nil || len(questions) != 3 {
		t.Fatalf("valid questions rejected: %v", err)
	}
}

func TestSafeTestFeedbackDoesNotExposeHiddenOutput(t *testing.T) {
	result := &sandbox.Result{Passed: false, ExitCode: 1, Stderr: "expected SECRET_ANSWER but got something else"}
	feedback := safeTestFeedback(result, false)
	if feedback == result.Stderr {
		t.Fatal("returned internal hidden-test output to learner")
	}
}
