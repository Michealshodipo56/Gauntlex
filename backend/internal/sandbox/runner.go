// Package sandbox runs a user's submitted code against a subject's real
// test suite inside an isolated Docker container. Per Gauntlex.md's core
// design principle, this server-side run is the source of truth — the
// user's own "it works locally" claim is never trusted.
package sandbox

import (
	"context"
	"errors"
	"fmt"
	"path"
	"path/filepath"
	"regexp"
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
	// LanguageShellCourse is the Gauntlex Shell course: real Bash, filesystem
	// and process tasks. It is only supported by the isolated worker.
	LanguageShellCourse Language = "shellcourse"
	LanguageC           Language = "c"
	LanguageCPP         Language = "cpp"
	LanguageJava        Language = "java"
	LanguageDart        Language = "dart"
	LanguageSolidity    Language = "solidity"
	LanguageHTML        Language = "html"
	LanguageCSS         Language = "css"
	LanguageSQL         Language = "sql"
	LanguageRuby        Language = "ruby"
	LanguagePHP         Language = "php"
	LanguageLua         Language = "lua"
	LanguagePerl        Language = "perl"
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
	// Modes maps a file path to an octal permission string (shellcourse test).
	Modes map[string]string `json:"modes,omitempty"`
	// Dirs lists empty directories to create (shellcourse test).
	Dirs []string `json:"dirs,omitempty"`
	// Command, Workspace and Cwd drive a shellcourse "session": one learner
	// command run against a snapshot of the learner's workspace.
	Command   string             `json:"command,omitempty"`
	Cwd       string             `json:"cwd,omitempty"`
	Workspace *WorkspaceSnapshot `json:"workspace,omitempty"`
}

// SnapshotEntry is one file or directory of a Shell workspace.
type SnapshotEntry struct {
	Path     string `json:"path"`
	Type     string `json:"type"` // "file", "dir" or "symlink" (Content is the target)
	Mode     string `json:"mode,omitempty"`
	Content  string `json:"content,omitempty"`
	Encoding string `json:"encoding,omitempty"` // "" is UTF-8 text, "base64" is binary
	Size     int64  `json:"size,omitempty"`
	// Omitted marks a file whose content was too large to round-trip.
	Omitted bool `json:"omitted,omitempty"`
}

// WorkspaceSnapshot is the Shell workspace the learner sees, round-tripped
// through the browser between terminal commands. The sandbox is rebuilt from it
// for every command, so only the filesystem and working directory persist.
type WorkspaceSnapshot struct {
	Entries   []SnapshotEntry `json:"entries"`
	Cwd       string          `json:"cwd,omitempty"`
	Truncated bool            `json:"truncated,omitempty"`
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
	// Snapshot is the workspace after a shellcourse session command.
	Snapshot *WorkspaceSnapshot `json:"snapshot,omitempty"`
}

// ErrShellCourseUnsupported is returned by runners that cannot isolate the
// Shell course. It is never simulated: only the worker may run these tasks.
var ErrShellCourseUnsupported = errors.New("the Shell course requires the isolated execution worker")

const (
	// Shell course limits: tasks are small scripts plus fixtures, but a
	// session workspace may hold several of them.
	MaxShellEntries      = 100
	MaxShellFileBytes    = 100_000
	MaxShellRequestBytes = 400_000
	MaxShellCommandBytes = 4_000
	MaxFiles             = 20
	MaxFileBytes         = 100_000
	MaxRequestBytes      = 200_000
	MaxOutputBytes       = 128_000
)

func ValidateRequest(req SubmitRequest) error {
	if req.Language == LanguageShellCourse {
		return validateShellCourse(req)
	}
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

func validShellPath(name string) bool {
	clean := path.Clean(name)
	return name != "" && len(name) <= 160 && clean == name && clean != "." && !path.IsAbs(name) && !strings.HasPrefix(name, "../") && !strings.ContainsAny(name, "\\\x00") && !strings.Contains(name, "\n")
}

var shellModePattern = regexp.MustCompile(`^[0-7]{3,4}$`)

func validateShellCourse(req SubmitRequest) error {
	switch req.Mode {
	case "test":
		if len(req.Files) == 0 || len(req.Files) > MaxShellEntries {
			return fmt.Errorf("submission must contain 1-%d files", MaxShellEntries)
		}
		total := 0
		for name, content := range req.Files {
			if !validShellPath(name) {
				return fmt.Errorf("invalid source file path")
			}
			if len(content) > MaxShellFileBytes {
				return fmt.Errorf("source file is too large")
			}
			total += len(content)
		}
		if total > MaxShellRequestBytes {
			return fmt.Errorf("submission is too large")
		}
		for name, mode := range req.Modes {
			if !validShellPath(name) || !shellModePattern.MatchString(mode) {
				return fmt.Errorf("invalid file mode")
			}
		}
		for _, dir := range req.Dirs {
			if !validShellPath(dir) {
				return fmt.Errorf("invalid directory path")
			}
		}
		return nil
	case "session":
		if req.Command == "" || len(req.Command) > MaxShellCommandBytes || strings.ContainsRune(req.Command, '\x00') {
			return fmt.Errorf("command must be 1-%d characters", MaxShellCommandBytes)
		}
		if req.Workspace == nil {
			return fmt.Errorf("workspace is required")
		}
		if req.Cwd != "" && req.Cwd != "." && !validShellPath(req.Cwd) {
			return fmt.Errorf("invalid working directory")
		}
		if len(req.Workspace.Entries) > MaxShellEntries {
			return fmt.Errorf("workspace has too many entries")
		}
		total := 0
		seen := make(map[string]bool, len(req.Workspace.Entries))
		for _, entry := range req.Workspace.Entries {
			if !validShellPath(entry.Path) || seen[entry.Path] {
				return fmt.Errorf("invalid workspace path")
			}
			seen[entry.Path] = true
			if entry.Type != "file" && entry.Type != "dir" && entry.Type != "symlink" {
				return fmt.Errorf("invalid workspace entry type")
			}
			if entry.Mode != "" && !shellModePattern.MatchString(entry.Mode) {
				return fmt.Errorf("invalid file mode")
			}
			if entry.Encoding != "" && entry.Encoding != "base64" {
				return fmt.Errorf("invalid file encoding")
			}
			if len(entry.Content) > MaxShellFileBytes*4/3+4 {
				return fmt.Errorf("workspace file is too large")
			}
			total += len(entry.Content)
		}
		if total > MaxShellRequestBytes {
			return fmt.Errorf("workspace is too large")
		}
		return nil
	}
	return fmt.Errorf("mode must be test or session")
}
