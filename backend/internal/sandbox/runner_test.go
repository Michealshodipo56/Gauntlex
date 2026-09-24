package sandbox

import (
	"strings"
	"testing"
)

func TestValidateRequest(t *testing.T) {
	valid := SubmitRequest{Language: LanguageGo, Mode: "run", Files: map[string]string{"main.go": "package main"}}
	if err := ValidateRequest(valid); err != nil {
		t.Fatalf("valid request rejected: %v", err)
	}
	bad := []SubmitRequest{
		{Language: LanguageGo, Mode: "run", Files: map[string]string{"../escape": "x"}},
		{Language: Language("brainfuck"), Mode: "run", Files: map[string]string{"main.bf": "x"}},
		{Language: LanguageGo, Mode: "delete", Files: map[string]string{"main.go": "x"}},
		{Language: LanguageGo, Mode: "run", Files: map[string]string{"main.go": strings.Repeat("x", MaxFileBytes+1)}},
	}
	for i, request := range bad {
		if ValidateRequest(request) == nil {
			t.Errorf("bad request %d was accepted", i)
		}
	}
}

func TestLimitedBuffer(t *testing.T) {
	buffer := &limitedBuffer{limit: 4}
	written, err := buffer.Write([]byte("123456"))
	if err != nil || written != 6 {
		t.Fatalf("Write() = %d, %v", written, err)
	}
	if got := buffer.String(); got != "1234\n[output truncated]" {
		t.Fatalf("unexpected output %q", got)
	}
}
