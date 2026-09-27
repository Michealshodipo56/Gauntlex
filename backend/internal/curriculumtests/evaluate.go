package curriculumtests

import (
	"context"
	"fmt"
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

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
			if result.TimedOut || result.ExitCode != 0 || normalize(result.Stdout) != normalize(item.Expected) {
				summary := fmt.Sprintf("Hidden test %d failed.", i+1)
				if result.TimedOut {
					summary = "Hidden tests timed out."
				} else if normalize(result.Stdout) != normalize(item.Expected) {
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
