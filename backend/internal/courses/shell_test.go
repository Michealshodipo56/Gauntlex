package courses

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

type shellCase struct {
	Starter struct {
		Files []struct{ Path, Mode, Content string } `json:"files"`
		Dirs  []string                               `json:"dirs"`
	} `json:"starter"`
	Reference []struct{ Path, Mode, Content string } `json:"reference"`
	Gated     bool                                   `json:"gated"`
}

func loadShellCases(t *testing.T) map[string]shellCase {
	t.Helper()
	raw, err := os.ReadFile("testdata/shell_cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases map[string]shellCase
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	return cases
}

// runShellCheckLocally mimics the isolated worker's test mode with bash on the
// test host so the real server-owned checks can be exercised in `go test`. It
// exists only in test code: production never runs learner commands locally.
func runShellCheckLocally(t *testing.T, request sandbox.SubmitRequest) sandbox.Result {
	t.Helper()
	if os.Geteuid() == 0 {
		t.Skip("run the Shell checks as a normal user")
	}
	if _, err := exec.LookPath("bash"); err != nil {
		t.Skip("bash is required for local Shell check tests")
	}
	base := t.TempDir()
	for name, content := range request.Files {
		target := filepath.Join(base, name)
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(target, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
		if mode, ok := request.Modes[name]; ok {
			value, _ := strconv.ParseUint(mode, 8, 32)
			if err := os.Chmod(target, os.FileMode(value)); err != nil {
				t.Fatal(err)
			}
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	command := exec.CommandContext(ctx, "bash", filepath.Join(base, "tests/run.sh"))
	command.Dir = base
	command.Env = append(os.Environ(), "GX_ROOT="+base)
	var stdout, stderr bytes.Buffer
	command.Stdout, command.Stderr = &stdout, &stderr
	err := command.Run()
	result := sandbox.Result{Stdout: stdout.String(), Stderr: stderr.String(), TimedOut: ctx.Err() != nil}
	if exit, ok := err.(*exec.ExitError); ok {
		result.ExitCode = exit.ExitCode()
	} else if err != nil {
		result.ExitCode = -1
	}
	result.Passed = ShellCheckPassed(result.Stdout, result.ExitCode, result.TimedOut)
	return result
}

func evaluateShell(t *testing.T, slug string, files map[string]string, modes map[string]string) sandbox.Result {
	t.Helper()
	request, err := PrepareShellCheck(slug, files, modes)
	if err != nil {
		t.Fatalf("%s: %v", slug, err)
	}
	return runShellCheckLocally(t, request)
}

func TestShellCatalogMatchesTrustedChallenges(t *testing.T) {
	if len(ShellCatalog) != 76 || len(ShellUnitOrder) != 76 || len(ShellUnitSlugs) != 76 || len(shellChallenges) != 76 {
		t.Fatalf("catalog sizes: %d %d %d %d", len(ShellCatalog), len(ShellUnitOrder), len(ShellUnitSlugs), len(shellChallenges))
	}
	for index, unit := range ShellCatalog {
		if unit.Slug != ShellUnitOrder[index] || unit.OrderIndex != index+1 {
			t.Fatalf("catalog order broke at %d: %s", index, unit.Slug)
		}
		wantID := fmt.Sprintf("SH-%03d", index+1)
		if unit.SourceID != wantID || !strings.HasPrefix(unit.Slug, fmt.Sprintf("shell-%03d-", index+1)) {
			t.Fatalf("authored order changed at %d: %s / %s", index, unit.Slug, unit.SourceID)
		}
		if unit.SourceKind != "local" || !strings.Contains(unit.SourceURL, "shell-curriculum/blob/") {
			t.Fatalf("%s lacks a pinned source", unit.Slug)
		}
		challenge, ok := shellChallenges[unit.Slug]
		if !ok {
			t.Fatalf("%s has no trusted challenge", unit.Slug)
		}
		if !strings.HasPrefix(challenge.Brief, "# "+wantID) {
			t.Fatalf("%s brief does not start with its authored heading", unit.Slug)
		}
		if challenge.Gated != unit.Gated {
			t.Fatalf("%s gate differs between catalog and checks", unit.Slug)
		}
		if challenge.Gated {
			if challenge.GateReason == "" || challenge.Check != "" {
				t.Fatalf("%s: gated tasks need a reason and no check", unit.Slug)
			}
			continue
		}
		if challenge.Contract == "" || challenge.Check == "" || len(challenge.Deliverables) == 0 {
			t.Fatalf("%s is missing its contract, check or deliverables", unit.Slug)
		}
	}
}

func TestShellModuleBoundariesFollowTheAuthoredReadme(t *testing.T) {
	want := map[int]int{1: 10, 2: 12, 3: 9, 4: 10, 5: 8, 6: 9, 7: 18}
	got := map[int]int{}
	last := 0
	for _, unit := range ShellCatalog {
		if unit.ModuleNumber < last {
			t.Fatalf("modules out of order at %s", unit.Slug)
		}
		last = unit.ModuleNumber
		got[unit.ModuleNumber]++
	}
	for module, count := range want {
		if got[module] != count {
			t.Fatalf("module %d has %d tasks, want %d", module, got[module], count)
		}
	}
}

func TestPrepareShellCheckUsesOnlyDeclaredDeliverables(t *testing.T) {
	const slug = "shell-024-store-a-value"
	task, _ := ShellTaskFor(slug)
	files := map[string]string{task.Deliverables[0]: "echo hi", "tests/run.sh": "exit 0", "tests/lib.sh": "exit 0", "../escape": "x", "fixture.txt": "fixture"}
	request, err := PrepareShellCheck(slug, files, map[string]string{task.Deliverables[0]: "4755"})
	if err != nil {
		t.Fatal(err)
	}
	if request.Language != sandbox.LanguageShellCourse || request.Mode != "test" {
		t.Fatalf("unexpected request: %+v", request)
	}
	for name := range request.Files {
		if name != "learner/"+task.Deliverables[0] && name != "tests/run.sh" && name != "tests/lib.sh" {
			t.Fatalf("unexpected file sent to the sandbox: %s", name)
		}
	}
	if request.Files["tests/run.sh"] == "exit 0" || request.Files["tests/lib.sh"] != shellHarness {
		t.Fatal("learner replaced the server-owned checks")
	}
	if got := request.Modes["learner/"+task.Deliverables[0]]; got != "755" {
		t.Fatalf("special mode bits were not stripped: %q", got)
	}
}

func TestPrepareShellCheckRequiresDeliverablesAndRefusesGatedUnits(t *testing.T) {
	if _, err := PrepareShellCheck("shell-024-store-a-value", map[string]string{"other.sh": "x"}, nil); err == nil {
		t.Fatal("missing deliverable accepted")
	}
	if _, err := PrepareShellCheck("shell-999-unknown", map[string]string{"solution.sh": "x"}, nil); err == nil {
		t.Fatal("unknown unit accepted")
	}
	original := shellChallenges["shell-024-store-a-value"]
	gated := original
	gated.Gated, gated.GateReason, gated.Check = true, "needs a real service", ""
	shellChallenges["shell-024-store-a-value"] = gated
	defer func() { shellChallenges["shell-024-store-a-value"] = original }()
	if _, err := PrepareShellCheck("shell-024-store-a-value", map[string]string{"solution.sh": "x"}, nil); err != ErrShellUnitGated {
		t.Fatalf("gated unit: %v", err)
	}
}

func TestShellCheckPassedNeedsTheHarnessVerdict(t *testing.T) {
	good := "PASS exits with status 0\n--\n3 of 3 checks passed\n"
	cases := []struct {
		name     string
		stdout   string
		exit     int
		timedOut bool
		want     bool
	}{
		{"harness verdict", good, 0, false, true},
		{"clean exit with no output", "", 0, false, false},
		{"output without a summary", "PASS forged\n", 0, false, false},
		{"mixed results", "PASS a\nFAIL b\n--\n1 of 2 checks passed\n", 0, false, false},
		{"incomplete summary", "PASS a\n--\n1 of 2 checks passed\n", 0, false, false},
		{"zero checks", "--\n0 of 0 checks passed\n", 0, false, false},
		{"nonzero exit", good, 1, false, false},
		{"timed out", good, 0, true, false},
	}
	for _, c := range cases {
		if got := ShellCheckPassed(c.stdout, c.exit, c.timedOut); got != c.want {
			t.Errorf("%s: got %v", c.name, got)
		}
	}
}

func TestShellCheckFeedbackReportsFailuresWithoutCheckSource(t *testing.T) {
	out := "PASS exits with status 0\nFAIL greets Ada\n     hint: quote it\n     got: Hello, |\n--\n1 of 2 checks passed\n"
	feedback := ShellCheckFeedback(out)
	for _, want := range []string{"1 of 2 checks passed", "FAIL greets Ada", "hint: quote it"} {
		if !strings.Contains(feedback, want) {
			t.Errorf("feedback lacks %q: %s", want, feedback)
		}
	}
	if strings.Contains(feedback, "PASS exits") {
		t.Error("feedback repeats passing checks")
	}
}

// The formal checks are exercised here against the real harness. A fast sample
// runs by default; GX_SHELL_FULL=1 runs every task (the same sweep as
// scripts/verify-shell-course.mjs).
func TestShellReferenceSolutionsPassAndStartersFail(t *testing.T) {
	cases := loadShellCases(t)
	sample := map[string]bool{"shell-001-where-am-i": true, "shell-004-build-a-workspace": true, "shell-024-store-a-value": true, "shell-025-read-user-input": true, "shell-026-accept-positional-arguments": true, "shell-050-read-every-line": true, "shell-059-archive-a-directory": true}
	for _, unit := range ShellCatalog {
		if unit.Gated || (os.Getenv("GX_SHELL_FULL") == "" && !sample[unit.Slug]) {
			continue
		}
		unit := unit
		t.Run(unit.SourceID, func(t *testing.T) {
			entry, ok := cases[unit.Slug]
			if !ok {
				if sample[unit.Slug] {
					t.Fatalf("no test data for %s", unit.Slug)
				}
				t.Skip("no test data")
			}
			reference, modes := map[string]string{}, map[string]string{}
			for _, file := range entry.Reference {
				reference[file.Path], modes[file.Path] = file.Content, file.Mode
			}
			if result := evaluateShell(t, unit.Slug, reference, modes); !result.Passed {
				t.Fatalf("reference solution failed:\n%s%s", result.Stdout, result.Stderr)
			}
			starter, starterModes := map[string]string{}, map[string]string{}
			for _, file := range entry.Starter.Files {
				starter[file.Path], starterModes[file.Path] = file.Content, file.Mode
			}
			for _, name := range shellChallenges[unit.Slug].Deliverables {
				if _, ok := starter[name]; !ok {
					starter[name] = ""
				}
			}
			if result := evaluateShell(t, unit.Slug, starter, starterModes); result.Passed {
				t.Fatal("untouched starter passed formal evaluation")
			}
		})
	}
}

func TestShellChecksRejectHardCodedAndUnquotedSolutions(t *testing.T) {
	const slug = "shell-024-store-a-value"
	for name, source := range map[string]string{
		"hard-coded output": "#!/usr/bin/env bash\necho 'Hello, Ada!'\n",
		"unquoted":          "#!/usr/bin/env bash\necho Hello, $name!\n",
		"empty":             "",
	} {
		if result := evaluateShell(t, slug, map[string]string{"solution.sh": source}, nil); result.Passed {
			t.Errorf("%s passed formal evaluation:\n%s", name, result.Stdout)
		}
	}
	good := evaluateShell(t, slug, map[string]string{"solution.sh": "#!/usr/bin/env bash\necho \"Hello, $name!\"\n"}, nil)
	if !good.Passed {
		t.Fatalf("correct solution failed:\n%s", good.Stdout)
	}
}

func TestSuccessfulCommandExitIsNotCompletion(t *testing.T) {
	// A script that exits 0 and prints nothing useful must not complete the task.
	result := evaluateShell(t, "shell-001-where-am-i", map[string]string{"solution.sh": "#!/usr/bin/env bash\nexit 0\n"}, nil)
	if result.Passed {
		t.Fatalf("a bare successful exit passed:\n%s", result.Stdout)
	}
	if result.ExitCode == 0 && ShellCheckPassed(result.Stdout, result.ExitCode, false) {
		t.Fatal("exit status alone granted completion")
	}
}

func TestShellBriefIncludesTheWorkspaceContract(t *testing.T) {
	brief, err := ShellBrief("shell-024-store-a-value")
	if err != nil || !strings.Contains(brief, "# SH-024") || !strings.Contains(brief, "Workspace contract:") {
		t.Fatalf("brief = %q, %v", brief, err)
	}
	if _, err := ShellBrief("shell-000-none"); err == nil {
		t.Fatal("unknown brief resolved")
	}
}

func TestPrepareShellSessionValidatesCommandAndWorkspace(t *testing.T) {
	workspace := &sandbox.WorkspaceSnapshot{Entries: []sandbox.SnapshotEntry{{Path: "docs", Type: "dir", Mode: "755"}, {Path: "docs/a.txt", Type: "file", Mode: "644", Content: "hi\n"}}}
	request, err := PrepareShellSession(workspace, "docs", "cat a.txt | wc -l")
	if err != nil || request.Mode != "session" || request.Cwd != "docs" || request.Language != sandbox.LanguageShellCourse {
		t.Fatalf("session = %+v, %v", request, err)
	}
	request, err = PrepareShellSession(workspace, "missing", "ls")
	if err != nil || request.Cwd != "" {
		t.Fatalf("unknown cwd should fall back to the workspace root: %+v, %v", request, err)
	}
	if _, err = PrepareShellSession(workspace, "", "sudo ls"); err == nil {
		t.Fatal("denied command accepted")
	}
	bad := &sandbox.WorkspaceSnapshot{Entries: []sandbox.SnapshotEntry{{Path: "../escape", Type: "file"}}}
	if _, err = PrepareShellSession(bad, "", "ls"); err == nil {
		t.Fatal("escaping workspace path accepted")
	}
}

func TestShellCommandPolicy(t *testing.T) {
	allowed := []string{
		"ls -la",
		"pwd",
		"mkdir -p practice/notes && cd practice",
		"cat data.txt | sort | uniq -c | sort -rn | head -3",
		"grep -r 'sudo' notes.txt",
		`echo "sudo is not a command here"`,
		"echo sudo",
		"chmod +x solution.sh && ./solution.sh --flag",
		"bash solution.sh > out.txt 2>&1",
		"for f in *.txt; do wc -l \"$f\"; done",
		"if [ -f a ]; then echo yes; else echo no; fi",
		"count=$(ls | wc -l); echo $count",
		"name=Ada bash solution.sh",
		"printf '%s\\n' a b | while read -r l; do echo \"$l\"; done",
		"cat <<EOF > note.txt\nsudo not run\nEOF\ncat note.txt",
		"greet() { echo hi; }; greet",
		"cat file 2>/dev/null || echo missing",
		"tar -czf backup.tgz notes && tar -tzf backup.tgz",
		"timeout 5 sleep 1",
		"curl -s http://localhost:8000/health",
		"curl -s http://127.0.0.1:8000/",
		"sleep 30 &",
		"trap 'echo bye' EXIT; echo run",
		"diff <(sort a) <(sort b)",
		"echo $((1 + 2))",
		"case $1 in a) echo a;; *) echo other;; esac",
	}
	for _, command := range allowed {
		if err := ValidateShellCommand(command); err != nil {
			t.Errorf("rejected %q: %v", command, err)
		}
	}
	denied := []string{
		"sudo ls",
		"ls && sudo rm -rf x",
		"echo ok; su root",
		"/usr/bin/sudo ls",
		"cat x | ssh host",
		"wget http://example.com/a",
		"apt install curl",
		"pip install requests",
		"npm install left-pad",
		"docker run alpine",
		"echo $(sudo id)",
		"echo `su`",
		"env sudo id",
		"timeout 5 ssh host",
		"xargs -n1 ssh",
		"VAR=1 sudo ls",
		"if true; then sudo ls; fi",
		"for i in 1; do wget x; done",
		"curl http://example.com/",
		"nc -l 9000",
		"(sudo ls)",
		"ls\nsudo ls",
		"echo \"$(sudo id)\"",
		"f() { sudo ls; }; f",
	}
	for _, command := range denied {
		if err := ValidateShellCommand(command); err == nil {
			t.Errorf("accepted %q", command)
		}
	}
	for _, command := range []string{"", "   ", strings.Repeat("a", MaxShellCommandLength+1), "ls\x00"} {
		if err := ValidateShellCommand(command); err == nil {
			t.Errorf("accepted invalid command %q", command)
		}
	}
}
