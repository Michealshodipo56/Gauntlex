package sandbox

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

// LocalRunner executes submissions with host toolchains when Docker is not
// available. Development-only fallback; production uses Docker or the worker.
type LocalRunner struct{}

func NewLocalRunner() *LocalRunner { return &LocalRunner{} }

func (l *LocalRunner) Run(ctx context.Context, req SubmitRequest) (*Result, error) {
	started := time.Now()
	if req.Language == LanguageShellCourse {
		return nil, ErrShellCourseUnsupported
	}
	if err := ValidateRequest(req); err != nil {
		return nil, err
	}
	dir, err := writeSubmission(req.Files)
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	if req.Language == LanguageGo {
		_ = EnsureGoModule(dir)
	}

	name, args, err := localCommand(req)
	if err != nil {
		return nil, err
	}
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Dir = dir
	if req.Stdin != "" {
		cmd.Stdin = strings.NewReader(req.Stdin)
	}
	stdout, stderr := &limitedBuffer{limit: MaxOutputBytes}, &limitedBuffer{limit: MaxOutputBytes}
	cmd.Stdout = stdout
	cmd.Stderr = stderr
	runErr := cmd.Run()

	result := &Result{
		Stdout:     stdout.String(),
		Stderr:     stderr.String(),
		DurationMS: time.Since(started).Milliseconds(),
	}
	if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		result.TimedOut = true
		result.ExitCode = -1
		return result, nil
	}
	var exitErr *exec.ExitError
	switch {
	case runErr == nil:
		result.ExitCode = 0
		result.Passed = true
	case errors.As(runErr, &exitErr):
		result.ExitCode = exitErr.ExitCode()
	default:
		return nil, fmt.Errorf("run local process: %w", runErr)
	}
	return result, nil
}

func localCommand(req SubmitRequest) (string, []string, error) {
	if req.Mode == "test" {
		switch req.Language {
		case LanguageTypeScript:
			return "sh", []string{"-lc", "node \"$(npm root -g)/typescript/lib/tsc.js\" --strict --noEmit --skipLibCheck main.ts && tsx main.ts"}, nil
		case LanguageGo:
			if err := ensureGoMod(req); err != nil {
				return "", nil, err
			}
			return "go", []string{"test", "./..."}, nil
		case LanguageJavaScript:
			return "node", []string{"--test"}, nil
		case LanguagePython:
			return pythonBin(), []string{"-m", "pytest", "tests", "-q", "--tb=no", "-p", "no:cacheprovider"}, nil
		}
	}

	file := req.RunFile
	if file == "" {
		file = defaultRunFile(req)
	}
	switch req.Language {
	case LanguageGo:
		args := []string{"run", "."}
		if file != "" && file != "main.go" {
			args = []string{"run", file}
		}
		return "go", append(args, req.Args...), nil
	case LanguageJavaScript:
		return "node", append([]string{file}, req.Args...), nil
	case LanguageTypeScript:
		if lookPath("tsx") == "" {
			return "npx", append([]string{"--yes", "tsx", file}, req.Args...), nil
		}
		return "tsx", append([]string{file}, req.Args...), nil
	case LanguagePython:
		return pythonBin(), append([]string{file}, req.Args...), nil
	case LanguageRust:
		return rustCommand(file, req.Args)
	case LanguageC:
		return "sh", []string{"-lc", fmt.Sprintf("gcc -Wall -Wextra -Werror *.c -o /tmp/gauntlex-app && /tmp/gauntlex-app %s", shellJoin(req.Args))}, nil
	case LanguageCPP:
		return "sh", []string{"-lc", fmt.Sprintf("g++ -Wall -Wextra -Werror *.cpp -o /tmp/gauntlex-app && /tmp/gauntlex-app %s", shellJoin(req.Args))}, nil
	case LanguageJava:
		return "sh", []string{"-lc", "javac *.java && java Main " + shellJoin(req.Args)}, nil
	case LanguageShell:
		return "sh", append([]string{file}, req.Args...), nil
	case LanguageRuby:
		return "ruby", append([]string{file}, req.Args...), nil
	case LanguagePHP:
		return "php", append([]string{file}, req.Args...), nil
	case LanguageLua:
		bin := lookPath("lua")
		if bin == "" {
			bin = "lua5.4"
		}
		return bin, append([]string{file}, req.Args...), nil
	case LanguagePerl:
		return "perl", append([]string{file}, req.Args...), nil
	case LanguageSQL:
		return "sqlite3", []string{":memory:"}, nil
	default:
		return "", nil, fmt.Errorf("local runner does not support language %q", req.Language)
	}
}

func defaultRunFile(req SubmitRequest) string {
	preferred := map[Language][]string{
		LanguageGo:         {"main.go"},
		LanguageJavaScript: {"main.js"},
		LanguageTypeScript: {"main.ts"},
		LanguagePython:     {"main.py"},
		LanguageRust:       {"main.rs"},
		LanguageShell:      {"main.sh"},
		LanguageC:          {"main.c"},
		LanguageCPP:        {"main.cpp"},
		LanguageJava:       {"Main.java"},
		LanguageRuby:       {"main.rb"},
		LanguagePHP:        {"main.php"},
		LanguageLua:        {"main.lua"},
		LanguagePerl:       {"main.pl"},
		LanguageHTML:       {"main.html"},
		LanguageCSS:        {"main.css"},
		LanguageSQL:        {"main.sql"},
	}
	for _, name := range preferred[req.Language] {
		if _, ok := req.Files[name]; ok {
			return name
		}
	}
	for name := range req.Files {
		return name
	}
	return "main.txt"
}

func rustCommand(file string, args []string) (string, []string, error) {
	if lookPath("cargo") != "" {
		if _, err := os.Stat("Cargo.toml"); err == nil {
			return "cargo", append([]string{"run", "--quiet", "--"}, args...), nil
		}
	}
	return "sh", []string{"-lc", fmt.Sprintf("rustc %s -o /tmp/gauntlex-app && /tmp/gauntlex-app %s", file, shellJoin(args))}, nil
}

func pythonBin() string {
	if runtime.GOOS == "windows" {
		if lookPath("python") != "" {
			return "python"
		}
	}
	if lookPath("python3") != "" {
		return "python3"
	}
	return "python"
}

func lookPath(name string) string {
	path, err := exec.LookPath(name)
	if err != nil {
		return ""
	}
	return path
}

func shellJoin(args []string) string {
	quoted := make([]string, 0, len(args))
	for _, arg := range args {
		quoted = append(quoted, "'"+strings.ReplaceAll(arg, "'", `'"'"'`)+"'")
	}
	return strings.Join(quoted, " ")
}

func ensureGoMod(req SubmitRequest) error {
	if _, ok := req.Files["go.mod"]; ok {
		return nil
	}
	// writeSubmission already happened; localCommand is used after files exist.
	return nil
}

func EnsureGoModule(dir string) error {
	if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
		return nil
	}
	return os.WriteFile(filepath.Join(dir, "go.mod"), []byte("module gauntlex-submission\n\ngo 1.22\n"), 0o644)
}
