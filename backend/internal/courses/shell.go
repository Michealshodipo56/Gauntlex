package courses

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

//go:embed shell_challenges.json
var shellChallengeJSON []byte

// shellHarness is the server-owned check library. Together with each task's
// check body it is written to the isolated sandbox at evaluation time and is
// never sent to the browser.
//
//go:embed shell_harness.sh
var shellHarness string

type shellChallenge struct {
	Brief        string   `json:"brief"`
	Contract     string   `json:"contract"`
	Deliverables []string `json:"deliverables"`
	Check        string   `json:"check"`
	Gated        bool     `json:"gated"`
	GateReason   string   `json:"gateReason"`
}

var shellChallenges = func() map[string]shellChallenge {
	var challenges map[string]shellChallenge
	if err := json.Unmarshal(shellChallengeJSON, &challenges); err != nil {
		panic(fmt.Sprintf("invalid embedded Shell curriculum: %v", err))
	}
	return challenges
}()

// ShellTask is the learner-visible, server-validated description of a unit.
type ShellTask struct {
	Brief        string
	Contract     string
	Deliverables []string
	Gated        bool
	GateReason   string
}

func ShellTaskFor(slug string) (ShellTask, bool) {
	challenge, ok := shellChallenges[slug]
	if !ok {
		return ShellTask{}, false
	}
	return ShellTask{Brief: challenge.Brief, Contract: challenge.Contract, Deliverables: append([]string{}, challenge.Deliverables...), Gated: challenge.Gated, GateReason: challenge.GateReason}, true
}

func ShellBrief(slug string) (string, error) {
	challenge, ok := shellChallenges[slug]
	if !ok || challenge.Brief == "" {
		return "", fmt.Errorf("unknown Shell brief")
	}
	return challenge.Brief + "\n\nWorkspace contract: " + challenge.Contract, nil
}

// ErrShellUnitGated marks a unit whose trusted evaluation is unavailable.
var ErrShellUnitGated = fmt.Errorf("evaluation is not available for this Shell task")

// PrepareShellCheck builds the formal evaluation request for a Shell unit.
//
// Only the unit's declared deliverable files are taken from the submission
// (with their permission bits); everything else the browser sent is ignored.
// The check then builds its own fixtures in fresh directories, so a learner
// cannot pass by editing fixtures or by shipping their own test files. The
// check body and harness are server-owned.
func PrepareShellCheck(slug string, files map[string]string, modes map[string]string) (sandbox.SubmitRequest, error) {
	challenge, ok := shellChallenges[slug]
	if !ok {
		return sandbox.SubmitRequest{}, fmt.Errorf("unknown Shell challenge")
	}
	if challenge.Gated || challenge.Check == "" {
		return sandbox.SubmitRequest{}, ErrShellUnitGated
	}
	request := sandbox.SubmitRequest{
		Language: sandbox.LanguageShellCourse,
		Mode:     "test",
		Files:    map[string]string{},
		Modes:    map[string]string{},
	}
	for _, name := range challenge.Deliverables {
		source, ok := files[name]
		if !ok {
			return sandbox.SubmitRequest{}, fmt.Errorf("missing %s", name)
		}
		request.Files["learner/"+name] = source
		request.Modes["learner/"+name] = normalizeShellMode(modes[name])
	}
	script := "#!/usr/bin/env bash\nGX_DELIVERABLES='" + strings.Join(challenge.Deliverables, " ") + "'\n" +
		". \"$(dirname \"$0\")/lib.sh\"\n" +
		"for d in $GX_DELIVERABLES; do [ -f \"$GX_LEARNER/$d\" ] || bad \"$d exists\"; done\n" +
		"[ \"$GX_FAIL\" = 0 ] || { gx_finish; exit 1; }\n" +
		challenge.Check + "\ngx_finish\n"
	request.Files["tests/lib.sh"] = shellHarness
	request.Files["tests/run.sh"] = script
	request.Modes["tests/run.sh"] = "755"
	request.Modes["tests/lib.sh"] = "644"
	if err := sandbox.ValidateRequest(request); err != nil {
		return sandbox.SubmitRequest{}, err
	}
	return request, nil
}

// ShellDeliverables returns the learner files that formal evaluation uses,
// which is also what is stored as the submission for audit.
func ShellDeliverables(slug string, files map[string]string) map[string]string {
	challenge := shellChallenges[slug]
	kept := make(map[string]string, len(challenge.Deliverables))
	for _, name := range challenge.Deliverables {
		if source, ok := files[name]; ok {
			kept[name] = source
		}
	}
	return kept
}

func normalizeShellMode(mode string) string {
	value, err := strconv.ParseUint(mode, 8, 32)
	if err != nil {
		return "644"
	}
	// Drop setuid, setgid and sticky bits: a deliverable only ever needs rwx.
	return fmt.Sprintf("%03o", value&0o777)
}

var shellSummaryLine = regexp.MustCompile(`^(\d+) of (\d+) checks passed$`)

var shellFailLine = regexp.MustCompile(`^(FAIL |\s+hint: |\s+got: )`)

// ShellCheckFeedback turns a check's PASS/FAIL report into learner-facing
// feedback. The report is written by the server-owned harness for exactly this
// purpose: it names the failed requirements, with a hint and the actual output,
// and never contains the check source.
func ShellCheckFeedback(stdout string) string {
	var failed []string
	summary := ""
	for _, line := range strings.Split(strings.ReplaceAll(stdout, "\r\n", "\n"), "\n") {
		switch {
		case shellFailLine.MatchString(line):
			failed = append(failed, strings.TrimRight(line, " \t"))
		case strings.HasSuffix(line, "checks passed"):
			summary = strings.TrimSpace(line)
		}
	}
	if len(failed) == 0 {
		if summary != "" {
			return summary + "."
		}
		return ""
	}
	if len(failed) > 16 {
		failed = append(failed[:16], "...")
	}
	text := strings.Join(failed, "\n")
	if summary != "" {
		text = summary + "\n" + text
	}
	if len(text) > 2400 {
		text = text[:2400] + "..."
	}
	return text
}

// ShellCheckPassed is true only when the harness reported success itself: a
// clean exit alone is never enough, so a check that crashed or printed nothing
// cannot complete a task.
func ShellCheckPassed(stdout string, exitCode int, timedOut bool) bool {
	if exitCode != 0 || timedOut {
		return false
	}
	hasPass, hasFail, complete := false, false, false
	for _, line := range strings.Split(stdout, "\n") {
		if m := shellSummaryLine.FindStringSubmatch(line); m != nil && m[1] == m[2] && m[1] != "0" {
			complete = true
		}
		if strings.HasPrefix(line, "PASS ") {
			hasPass = true
		}
		if strings.HasPrefix(line, "FAIL ") {
			hasFail = true
		}
	}
	return hasPass && !hasFail && complete
}

// PrepareShellSession validates one terminal command and the workspace it runs
// against. The command is only ever executed by the isolated worker.
func PrepareShellSession(workspace *sandbox.WorkspaceSnapshot, cwd, command string) (sandbox.SubmitRequest, error) {
	if err := ValidateShellCommand(command); err != nil {
		return sandbox.SubmitRequest{}, err
	}
	if workspace == nil {
		workspace = &sandbox.WorkspaceSnapshot{}
	}
	if cwd == "" {
		cwd = workspace.Cwd
	}
	if cwd == "." {
		cwd = ""
	}
	if cwd != "" {
		isDir := false
		for _, entry := range workspace.Entries {
			if entry.Path == cwd && entry.Type == "dir" {
				isDir = true
			}
		}
		if !isDir {
			// Fall back to the workspace root rather than failing the command.
			cwd = ""
		}
	}
	request := sandbox.SubmitRequest{Language: sandbox.LanguageShellCourse, Mode: "session", Command: command, Cwd: cwd, Workspace: workspace}
	if err := sandbox.ValidateRequest(request); err != nil {
		return sandbox.SubmitRequest{}, err
	}
	return request, nil
}

// ShellUnitGated reports a unit's gate, if any.
func ShellUnitGated(slug string) (string, bool) {
	challenge, ok := shellChallenges[slug]
	if !ok {
		return "", false
	}
	return challenge.GateReason, challenge.Gated
}
