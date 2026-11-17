package sandbox

import (
	"context"
	"errors"
	"fmt"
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

func TestShellCourseRequestValidation(t *testing.T) {
	good := []SubmitRequest{
		{Language: LanguageShellCourse, Mode: "test", Files: map[string]string{"learner/solution.sh": "echo hi", "tests/run.sh": "#"}, Modes: map[string]string{"learner/solution.sh": "755"}},
		{Language: LanguageShellCourse, Mode: "session", Command: "ls -la", Workspace: &WorkspaceSnapshot{Entries: []SnapshotEntry{{Path: "a", Type: "dir", Mode: "755"}, {Path: "a/b.txt", Type: "file", Mode: "644", Content: "x"}, {Path: "l", Type: "symlink", Content: "a"}}}},
		{Language: LanguageShellCourse, Mode: "session", Command: "pwd", Cwd: "a", Workspace: &WorkspaceSnapshot{}},
	}
	for i, request := range good {
		if err := ValidateRequest(request); err != nil {
			t.Errorf("good request %d rejected: %v", i, err)
		}
	}
	tooMany := map[string]string{}
	for i := 0; i <= MaxShellEntries; i++ {
		tooMany[fmt.Sprintf("learner/f%d", i)] = "x"
	}
	bad := map[string]SubmitRequest{
		"run mode":            {Language: LanguageShellCourse, Mode: "run", Files: map[string]string{"a": "x"}},
		"traversal":           {Language: LanguageShellCourse, Mode: "test", Files: map[string]string{"learner/../x": "x"}},
		"absolute":            {Language: LanguageShellCourse, Mode: "test", Files: map[string]string{"/etc/passwd": "x"}},
		"backslash":           {Language: LanguageShellCourse, Mode: "test", Files: map[string]string{`learner\x`: "x"}},
		"large file":          {Language: LanguageShellCourse, Mode: "test", Files: map[string]string{"learner/a": strings.Repeat("x", MaxShellFileBytes+1)}},
		"too many files":      {Language: LanguageShellCourse, Mode: "test", Files: tooMany},
		"bad mode":            {Language: LanguageShellCourse, Mode: "test", Files: map[string]string{"learner/a": "x"}, Modes: map[string]string{"learner/a": "rwx"}},
		"bad dir":             {Language: LanguageShellCourse, Mode: "test", Files: map[string]string{"learner/a": "x"}, Dirs: []string{"../up"}},
		"empty command":       {Language: LanguageShellCourse, Mode: "session", Workspace: &WorkspaceSnapshot{}},
		"nul command":         {Language: LanguageShellCourse, Mode: "session", Command: "ls\x00", Workspace: &WorkspaceSnapshot{}},
		"long command":        {Language: LanguageShellCourse, Mode: "session", Command: strings.Repeat("a", MaxShellCommandBytes+1), Workspace: &WorkspaceSnapshot{}},
		"no workspace":        {Language: LanguageShellCourse, Mode: "session", Command: "ls"},
		"bad cwd":             {Language: LanguageShellCourse, Mode: "session", Command: "ls", Cwd: "../x", Workspace: &WorkspaceSnapshot{}},
		"duplicate path":      {Language: LanguageShellCourse, Mode: "session", Command: "ls", Workspace: &WorkspaceSnapshot{Entries: []SnapshotEntry{{Path: "a", Type: "file"}, {Path: "a", Type: "dir"}}}},
		"bad entry type":      {Language: LanguageShellCourse, Mode: "session", Command: "ls", Workspace: &WorkspaceSnapshot{Entries: []SnapshotEntry{{Path: "a", Type: "device"}}}},
		"bad encoding":        {Language: LanguageShellCourse, Mode: "session", Command: "ls", Workspace: &WorkspaceSnapshot{Entries: []SnapshotEntry{{Path: "a", Type: "file", Encoding: "rot13"}}}},
		"workspace traversal": {Language: LanguageShellCourse, Mode: "session", Command: "ls", Workspace: &WorkspaceSnapshot{Entries: []SnapshotEntry{{Path: "../a", Type: "file"}}}},
	}
	for name, request := range bad {
		if ValidateRequest(request) == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}

func TestLocalAndDockerRunnersNeverSimulateTheShellCourse(t *testing.T) {
	request := SubmitRequest{Language: LanguageShellCourse, Mode: "session", Command: "ls", Workspace: &WorkspaceSnapshot{}}
	for name, runner := range map[string]Runner{"docker": NewDockerRunner(), "local": &LocalRunner{}} {
		if _, err := runner.Run(context.Background(), request); !errors.Is(err, ErrShellCourseUnsupported) {
			t.Errorf("%s runner: %v", name, err)
		}
	}
}
