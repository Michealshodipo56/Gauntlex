package sandbox

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// DockerRunner shells out to the `docker` CLI rather than linking the Docker
// SDK, so the backend has no extra build-time dependency on the container
// runtime — it just needs `docker` on PATH at deploy time.
type DockerRunner struct {
	// MemoryLimit and CPULimit are passed straight to `docker run`, e.g.
	// "256m" and "1". Zero values fall back to the package defaults below.
	MemoryLimit string
	CPULimit    string
}

const (
	defaultMemoryLimit = "256m"
	defaultCPULimit    = "1"
	defaultPidsLimit   = "128"
)

func NewDockerRunner() *DockerRunner {
	return &DockerRunner{MemoryLimit: defaultMemoryLimit, CPULimit: defaultCPULimit}
}

func ValidateDockerRuntime(ctx context.Context) error {
	if output, err := exec.CommandContext(ctx, "docker", "info", "--format", "{{.ServerVersion}}").CombinedOutput(); err != nil {
		return fmt.Errorf("docker daemon unavailable: %w (%s)", err, strings.TrimSpace(string(output)))
	}
	for _, cfg := range languageImages {
		if output, err := exec.CommandContext(ctx, "docker", "image", "inspect", cfg.image).CombinedOutput(); err != nil {
			return fmt.Errorf("sandbox image %s unavailable: %w (%s)", cfg.image, err, strings.TrimSpace(string(output)))
		}
	}
	return nil
}

func (d *DockerRunner) Run(ctx context.Context, req SubmitRequest) (*Result, error) {
	started := time.Now()
	if req.Language == LanguageShellCourse {
		return nil, ErrShellCourseUnsupported
	}
	if err := ValidateRequest(req); err != nil {
		return nil, err
	}
	cfg, err := configFor(req.Language)
	if err != nil {
		return nil, err
	}

	submissionDir, err := writeSubmission(req.Files)
	if err != nil {
		return nil, fmt.Errorf("write submission: %w", err)
	}
	defer os.RemoveAll(submissionDir)

	args := []string{
		"run", "--rm",
		"--network", "none", // no network access during test execution
		"--read-only",
		"--cap-drop", "ALL",
		"--security-opt", "no-new-privileges",
		"--memory", firstNonEmpty(d.MemoryLimit, defaultMemoryLimit),
		"--cpus", firstNonEmpty(d.CPULimit, defaultCPULimit),
		"--pids-limit", defaultPidsLimit,
		"--tmpfs", "/tmp:rw,nosuid,nodev,size=128m",
		"--env", "HOME=/tmp",
		"--env", "GOCACHE=/tmp/go-cache",
		"--env", "CARGO_TARGET_DIR=/tmp/cargo-target",
		"-v", submissionDir + ":/workspace/submission:ro",
		"-w", "/workspace/submission",
		cfg.image,
	}
	command, err := commandFor(cfg, req)
	if err != nil {
		return nil, err
	}
	args = append(args, command...)

	cmd := exec.CommandContext(ctx, "docker", args...)
	stdout, stderr := &limitedBuffer{limit: MaxOutputBytes}, &limitedBuffer{limit: MaxOutputBytes}
	cmd.Stdout = stdout
	cmd.Stderr = stderr
	if req.Stdin != "" {
		cmd.Stdin = strings.NewReader(req.Stdin)
	}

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
		result.Passed = false
	default:
		return nil, fmt.Errorf("run sandbox container: %w", runErr)
	}

	return result, nil
}

type limitedBuffer struct {
	data      []byte
	limit     int
	truncated bool
}

func (b *limitedBuffer) Write(p []byte) (int, error) {
	original := len(p)
	remaining := b.limit - len(b.data)
	if remaining > 0 {
		if len(p) > remaining {
			p = p[:remaining]
			b.truncated = true
		}
		b.data = append(b.data, p...)
	} else {
		b.truncated = true
	}
	return original, nil
}
func (b *limitedBuffer) String() string {
	if b.truncated {
		return string(b.data) + "\n[output truncated]"
	}
	return string(b.data)
}

func writeSubmission(files map[string]string) (string, error) {
	dir, err := os.MkdirTemp("", "gauntlex-submission-*")
	if err != nil {
		return "", err
	}

	for relPath, content := range files {
		clean := filepath.Clean(relPath)
		if filepath.IsAbs(relPath) || clean == ".." || strings.HasPrefix(clean, ".."+string(filepath.Separator)) {
			return "", fmt.Errorf("invalid source file path")
		}
		fullPath := filepath.Join(dir, clean)
		if err := os.MkdirAll(filepath.Dir(fullPath), 0o755); err != nil {
			return "", err
		}
		if err := os.WriteFile(fullPath, []byte(content), 0o644); err != nil {
			return "", err
		}
	}

	return dir, nil
}

func firstNonEmpty(a, b string) string {
	if a != "" {
		return a
	}
	return b
}
