package httpserver

import (
	"errors"
	"testing"
)

func TestTerminalFailureMessageShowsTheWorkersLearnerFacingExplanation(t *testing.T) {
	worker := errors.New("execution worker returned 502 Bad Gateway: The sandbox could not read your workspace back. Your files were not changed.")
	if got := terminalFailureMessage(worker); got != "The sandbox could not read your workspace back. Your files were not changed." {
		t.Fatalf("worker explanation = %q", got)
	}
	for _, err := range []error{
		errors.New("execution worker returned 502 Bad Gateway"),
		errors.New("Post \"http://127.0.0.1:8090/execute\": dial tcp 127.0.0.1:8090: connect: connection refused"),
	} {
		got := terminalFailureMessage(err)
		if got != "the terminal is temporarily unavailable; please retry" {
			t.Fatalf("%v produced %q, which must not leak internals", err, got)
		}
	}
}
