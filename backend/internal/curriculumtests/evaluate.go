package curriculumtests

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

// HasSuite reports whether Gauntlex has a trusted, server-owned formal test
// suite for the subject. It deliberately excludes the compile/run fallback:
// compiling successfully is not enough to complete curriculum work.
func HasSuite(slug string) bool {
	_, ok := suiteFor(slug)
	return ok
}

// PrepareFormalRequest builds the isolated worker request for a trusted suite.
// Hidden test source is added here on the server and is never accepted from or
// returned to the learner's browser.
func PrepareFormalRequest(slug, language string, files map[string]string) (sandbox.SubmitRequest, bool, error) {
	spec, ok := suiteFor(slug)
	if !ok {
		return sandbox.SubmitRequest{}, false, nil
	}
	lang := languageOf(language)
	prepared := copyFiles(files)
	if lang == sandbox.LanguageGo {
		// Keep the module directive compatible with the Go toolchain bundled in
		// the isolated runtime. A future version here can trigger an attempted
		// network toolchain download, which the sandbox correctly blocks.
		prepared["go.mod"] = "module gauntlex-submission\n\ngo 1.22\n"
	}

	switch spec.Kind {
	case "go_test":
		prepared["gauntlex_hidden_test.go"] = strings.ReplaceAll(spec.TestFile, "{{pkg}}", packageName(files))
		return sandbox.SubmitRequest{Language: lang, Mode: "test", Files: prepared}, true, nil
	case "stdout":
		testSource, err := stdoutTestSource(packageName(files), spec)
		if err != nil {
			return sandbox.SubmitRequest{}, true, err
		}
		prepared["gauntlex_hidden_test.go"] = testSource
		return sandbox.SubmitRequest{Language: lang, Mode: "test", Files: prepared}, true, nil
	case "js_test", "py_test":
		// These catalog forms remain available to the evaluator, but release
		// eligibility only uses suites that can be sent as one isolated request.
		return sandbox.SubmitRequest{}, false, nil
	default:
		return sandbox.SubmitRequest{}, true, fmt.Errorf("unsupported trusted suite kind %q", spec.Kind)
	}
}

func stdoutTestSource(pkg string, spec suite) (string, error) {
	cases := spec.Cases
	if len(cases) == 0 {
		cases = []caseSpec{{Expected: spec.Expected}}
	}
	encoded, err := json.Marshal(cases)
	if err != nil {
		return "", err
	}
	return `package ` + pkg + `

import (
  "encoding/json"
  "os/exec"
  "strings"
  "testing"
)

func TestGauntlexHidden(t *testing.T) {
  var cases []struct {
    Stdin string   ` + "`json:\"Stdin\"`" + `
    Args []string ` + "`json:\"Args\"`" + `
    Expected string ` + "`json:\"Expected\"`" + `
  }
  if err := json.Unmarshal([]byte(` + fmt.Sprintf("%q", string(encoded)) + `), &cases); err != nil { t.Fatal("invalid trusted tests") }
  normalize := func(value string) string { return strings.TrimRight(strings.ReplaceAll(value, "\r\n", "\n"), "\n") }
  for index, item := range cases {
    args := append([]string{"run", "."}, item.Args...)
    command := exec.Command("go", args...)
    command.Stdin = strings.NewReader(item.Stdin)
    output, err := command.CombinedOutput()
    if err != nil { t.Fatalf("case %d did not run successfully", index+1) }
    if ` + fmt.Sprintf("%t", spec.ExactOutput) + ` && string(output) != item.Expected || !` + fmt.Sprintf("%t", spec.ExactOutput) + ` && normalize(string(output)) != normalize(item.Expected) { t.Fatalf("case %d output did not match", index+1) }
  }
}
`, nil
}

type Report struct {
	Passed   bool   `json:"passed"`
	Stdout   string `json:"stdout"`
	Stderr   string `json:"stderr"`
	Summary  string `json:"summary"`
	ExitCode int    `json:"exitCode"`
	TimedOut bool   `json:"timedOut"`
}

func Evaluate(ctx context.Context, runner sandbox.Runner, slug, language string, files map[string]string) (*Report, error) {
	if len(files) == 0 {
		return &Report{Summary: "No source files were submitted."}, nil
	}
	lang := languageOf(language)
	prepared := copyFiles(files)
	if lang == sandbox.LanguageGo {
		if _, ok := prepared["go.mod"]; !ok {
			prepared["go.mod"] = "module gauntlex-submission\n\ngo 1.22\n"
		}
	}

	if spec, ok := suiteFor(slug); ok {
		return runSuite(ctx, runner, lang, prepared, spec)
	}
	return runFallback(ctx, runner, lang, prepared)
}

func runSuite(ctx context.Context, runner sandbox.Runner, lang sandbox.Language, files map[string]string, spec suite) (*Report, error) {
	switch spec.Kind {
	case "go_test":
		pkg := packageName(files)
		testName := "gauntlex_hidden_test.go"
		files[testName] = strings.ReplaceAll(spec.TestFile, "{{pkg}}", pkg)
		result, err := runner.Run(ctx, sandbox.SubmitRequest{Language: lang, Mode: "test", Files: files})
		if err != nil {
			return nil, err
		}
		return reportFrom(result, result.Passed, testSummary(result, "Hidden Go tests")), nil
	case "js_test":
		files["gauntlex_hidden_test.js"] = spec.TestFile
		result, err := runner.Run(ctx, sandbox.SubmitRequest{Language: lang, Mode: "run", Files: files, RunFile: "gauntlex_hidden_test.js"})
		if err != nil {
			return nil, err
		}
		return reportFrom(result, result.ExitCode == 0 && !result.TimedOut, testSummary(result, "Hidden JavaScript tests")), nil
	case "py_test":
		files["gauntlex_hidden_test.py"] = spec.TestFile
		result, err := runner.Run(ctx, sandbox.SubmitRequest{Language: lang, Mode: "run", Files: files, RunFile: "gauntlex_hidden_test.py"})
		if err != nil {
			return nil, err
		}
		return reportFrom(result, result.ExitCode == 0 && !result.TimedOut, testSummary(result, "Hidden Python tests")), nil
	default:
		cases := spec.Cases
		if len(cases) == 0 {
			cases = []caseSpec{{Expected: spec.Expected}}
		}
		var stdout, stderr strings.Builder
		for i, item := range cases {
			result, err := runner.Run(ctx, sandbox.SubmitRequest{
				Language: lang, Mode: "run", Files: files, Stdin: item.Stdin, Args: item.Args,
			})
			if err != nil {
				return nil, err
			}
			fmt.Fprintf(&stdout, "=== case %d ===\n%s\n", i+1, result.Stdout)
			if result.Stderr != "" {
				fmt.Fprintf(&stderr, "=== case %d ===\n%s\n", i+1, result.Stderr)
			}
			if result.TimedOut || result.ExitCode != 0 || !outputMatches(spec.ExactOutput, result.Stdout, item.Expected) {
				summary := fmt.Sprintf("Hidden test %d failed.", i+1)
				if result.TimedOut {
					summary = "Hidden tests timed out."
				} else if !outputMatches(spec.ExactOutput, result.Stdout, item.Expected) {
					summary = fmt.Sprintf("Hidden test %d produced unexpected output.", i+1)
				}
				return &Report{
					Passed:   false,
					Stdout:   stdout.String(),
					Stderr:   stderr.String(),
					Summary:  summary,
					ExitCode: result.ExitCode,
					TimedOut: result.TimedOut,
				}, nil
			}
		}
		return &Report{Passed: true, Stdout: stdout.String(), Stderr: stderr.String(), Summary: "All hidden tests passed."}, nil
	}
}

func runFallback(ctx context.Context, runner sandbox.Runner, lang sandbox.Language, files map[string]string) (*Report, error) {
	if looksLikeStarter(files) {
		return &Report{Summary: "Hidden tests rejected the starter template. Implement the subject before submitting."}, nil
	}
	result, err := runner.Run(ctx, sandbox.SubmitRequest{Language: lang, Mode: "run", Files: files})
	if err != nil {
		return nil, err
	}
	if result.TimedOut {
		return reportFrom(result, false, "Hidden tests timed out."), nil
	}
	if result.ExitCode != 0 {
		return reportFrom(result, false, "The program did not compile or exited with an error during hidden evaluation."), nil
	}
	if normalize(result.Stdout) == "Hello, Gauntlex!" {
		return reportFrom(result, false, "Hidden tests rejected the default starter output. Implement the subject."), nil
	}
	return reportFrom(result, true, "Hidden evaluation passed: the program compiled, ran, and is no longer the starter template."), nil
}

func reportFrom(result *sandbox.Result, passed bool, summary string) *Report {
	return &Report{
		Passed:   passed,
		Stdout:   result.Stdout,
		Stderr:   result.Stderr,
		Summary:  summary,
		ExitCode: result.ExitCode,
		TimedOut: result.TimedOut,
	}
}

func testSummary(result *sandbox.Result, label string) string {
	if result.TimedOut {
		return label + " timed out."
	}
	if result.Passed || result.ExitCode == 0 {
		return label + " passed."
	}
	return label + " failed."
}

func copyFiles(files map[string]string) map[string]string {
	next := make(map[string]string, len(files)+2)
	for name, content := range files {
		next[name] = content
	}
	return next
}

// Strict authored tasks compare raw bytes. Other legacy suites preserve their
// existing comparison semantics until each task is reviewed separately.
func outputMatches(exact bool, actual, expected string) bool {
	if exact {
		return actual == expected
	}
	return normalize(actual) == normalize(expected)
}
