// Package sandbox runs a user's submitted code against a subject's real
// test suite inside an isolated Docker container. Per Gauntlex.md's core
// design principle, this server-side run is the source of truth — the
// user's own "it works locally" claim is never trusted.
package sandbox

import (
	"context"
	"fmt"
	"path/filepath"
	"strings"
)

// Language identifies which sandbox image + test-run convention to use.
// Every 01-edu subject is tagged with one of these based on its curriculum
// language (see 01-CURRICULUM-MAP.md §3 for which subjects have real tests
// today — most don't yet, which is the open item tracked in §8.7).
type Language string

const (
	LanguageGo         Language = "go"
	LanguageJavaScript Language = "javascript"
	LanguageTypeScript Language = "typescript"
	LanguagePython     Language = "python"
	LanguageRust       Language = "rust"
	LanguageShell      Language = "shell"
	LanguageC          Language = "c"
	LanguageCPP        Language = "cpp"
	LanguageJava       Language = "java"
	LanguageDart       Language = "dart"
	LanguageSolidity   Language = "solidity"
	LanguageHTML       Language = "html"
	LanguageCSS        Language = "css"
	LanguageSQL        Language = "sql"
	LanguageRuby       Language = "ruby"
	LanguagePHP        Language = "php"
	LanguageLua        Language = "lua"
	LanguagePerl       Language = "perl"
)

type SubmitRequest struct {
	Language Language `json:"language"`
	Mode     string   `json:"mode"` // "run" for playground execution, "test" for formal evaluation
	// Files maps a relative path within the submission to its contents,
	// e.g. {"main.go": "package main\n..."}.
	Files   map[string]string `json:"files"`
	Stdin   string            `json:"stdin,omitempty"`
	Args    []string          `json:"args,omitempty"`
	RunFile string            `json:"runFile,omitempty"`
}

type Result struct {
	Passed   bool   `json:"passed"`
	Stdout   string `json:"stdout"`
	Stderr   string `json:"stderr"`
	ExitCode int    `json:"exitCode"`
	// TimedOut is true if the run was killed for exceeding the sandbox's
	// time budget rather than finishing on its own.
	TimedOut   bool  `json:"timedOut"`
	DurationMS int64 `json:"durationMS"`
}

const (
	MaxFiles        = 20
	MaxFileBytes    = 100_000
	MaxRequestBytes = 200_000
	MaxOutputBytes  = 128_000
)

func ValidateRequest(req SubmitRequest) error {
	if _, err := configFor(req.Language); err != nil {
		return err
	}
	if req.Mode != "run" && req.Mode != "test" {
		return fmt.Errorf("mode must be run or test")
	}
	if len(req.Files) == 0 || len(req.Files) > MaxFiles {
		return fmt.Errorf("submission must contain 1-%d files", MaxFiles)
	}
	total := 0
	for name, content := range req.Files {
		clean := filepath.Clean(name)
		if name == "" || len(name) > 120 || filepath.IsAbs(name) || clean == "." || clean == ".." || strings.HasPrefix(clean, ".."+string(filepath.Separator)) || strings.ContainsRune(name, '\x00') {
			return fmt.Errorf("invalid source file path")
		}
		if len(content) > MaxFileBytes {
			return fmt.Errorf("source file is too large")
		}
		total += len(content)
	}
	if total > MaxRequestBytes {
		return fmt.Errorf("submission is too large")
	}
	return nil
}

// Runner executes one submission and returns its outcome. The Docker-backed
// implementation is the only one meant for production use; a fake
// implementation can satisfy this interface for tests that don't want to
// actually spin up containers.
type Runner interface {
	Run(ctx context.Context, req SubmitRequest) (*Result, error)
}

// ReadinessChecker is implemented by production runners that can verify their
// downstream execution service without running learner code in the API process.
type ReadinessChecker interface {
	Ready(ctx context.Context) error
}
