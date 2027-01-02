package curriculumtests

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

func TestNormalize(t *testing.T) {
	if normalize("abc\r\n") != "abc" {
		t.Fatal("expected trailing newline to be ignored")
	}
}

func TestLooksLikeStarter(t *testing.T) {
	if !looksLikeStarter(map[string]string{"main.go": "package main\n\nfunc main() {\n    // Write your solution here\n    fmt.Println(\"Hello, Gauntlex!\")\n}"}) {
		t.Fatal("starter template should be rejected")
	}
	if looksLikeStarter(map[string]string{"main.go": "package main\nfunc main() { print(\"Hello World!\") }\n"}) {
		t.Fatal("real hello solution should not look like the starter")
	}
}

func TestPrepareFormalRequestBuildsFunctionSuite(t *testing.T) {
	request, ok, err := PrepareFormalRequest("printnbr", "go", map[string]string{
		"main.go":                   "package piscine\nfunc PrintNbr(n int) {}",
		"gauntlex_hidden_test.go":   "package piscine // forged",
		"another_learner_source.go": "package piscine",
	})
	if err != nil || !ok {
		t.Fatalf("expected trusted suite: ok=%v err=%v", ok, err)
	}
	if request.Language != sandbox.LanguageGo || request.Mode != "test" {
		t.Fatalf("unexpected request: %#v", request)
	}
	trusted := request.Files["gauntlex_hidden_test.go"]
	if strings.Contains(trusted, "forged") || !strings.Contains(trusted, "TestPrintNbr") || !strings.HasPrefix(trusted, "package piscine") {
		t.Fatalf("hidden test was not server-owned: %q", trusted)
	}
}

func TestPrepareFormalRequestBuildsArgumentCases(t *testing.T) {
	request, ok, err := PrepareFormalRequest("displayfirstparam", "go", map[string]string{"main.go": "package main\nfunc main(){}"})
	if err != nil || !ok {
		t.Fatalf("expected trusted suite: ok=%v err=%v", ok, err)
	}
	testSource := request.Files["gauntlex_hidden_test.go"]
	if !strings.Contains(testSource, "gauntlex") || !strings.Contains(testSource, "extra") || !strings.Contains(testSource, "command.Stdin") {
		t.Fatalf("argument/stdin evaluator missing: %s", testSource)
	}
}

func TestPrepareFormalRequestRejectsUnknownSubject(t *testing.T) {
	_, ok, err := PrepareFormalRequest("not-released", "go", map[string]string{"main.go": "package main"})
	if err != nil || ok {
		t.Fatalf("unknown subject should not be releasable: ok=%v err=%v", ok, err)
	}
}

func TestIntroductoryFixedOutputMatchesAuthoredNewline(t *testing.T) {
	expected := map[string]string{
		"hello": "Hello World!\n", "displayp": "P\n", "displays": "S\n",
		"only1": "1", "onlya": "a", "onlyb": "B", "onlyf": "f", "onlyz": "z",
		"printalphabet":        "abcdefghijklmnopqrstuvwxyz\n",
		"printreversealphabet": "zyxwvutsrqponmlkjihgfedcba\n",
	}
	for slug, bytes := range expected {
		t.Run(slug, func(t *testing.T) {
			spec, ok := suiteFor(slug)
			if !ok || !spec.ExactOutput || len(spec.Cases) != 3 {
				t.Fatal("missing exact output and argument cases")
			}
			for _, c := range spec.Cases {
				if c.Expected != bytes || !outputMatches(spec.ExactOutput, bytes, c.Expected) {
					t.Fatal("authored output rejected")
				}
				for _, invalid := range []string{strings.TrimSuffix(bytes, "\n"), bytes + "\n", bytes + " ", " " + bytes} {
					if invalid != bytes && outputMatches(spec.ExactOutput, invalid, c.Expected) {
						t.Fatalf("accepted wrong bytes %q", invalid)
					}
				}
			}
			generated, err := stdoutTestSource("main", spec)
			if err != nil || !strings.Contains(generated, "true && string(output) != item.Expected") {
				t.Fatalf("generated evaluator lacks strict comparison: %v", err)
			}
		})
	}
	legacy, _ := suiteFor("displayfirstparam")
	if legacy.ExactOutput || !outputMatches(legacy.ExactOutput, "gauntlex\n", "gauntlex") {
		t.Fatal("legacy comparison unexpectedly changed")
	}
}

func TestGeneratedIntroductoryStdoutEvaluator(t *testing.T) {
	cases := []struct {
		name, slug, statement string
		pass                  bool
	}{
		{"single_character", "onlya", `fmt.Print("a")`, true},
		{"extra_newline", "onlya", `fmt.Println("a")`, false},
		{"mandatory_newline", "hello", `fmt.Println("Hello World!")`, true},
		{"missing_newline", "hello", `fmt.Print("Hello World!")`, false},
		{"double_newline", "hello", `fmt.Println("Hello World!\n")`, false},
		{"argument_dependent", "onlya", `if len(os.Args) == 1 { fmt.Print("a") }`, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			source := "package main\nimport (\"fmt\"; \"os\")\nfunc main(){_ = os.Args; " + tc.statement + "}\n"
			req, ok, err := PrepareFormalRequest(tc.slug, "go", map[string]string{"main.go": source})
			if err != nil || !ok {
				t.Fatalf("prepare trusted tests: %v", err)
			}
			dir := t.TempDir()
			for path, content := range req.Files {
				if err := os.WriteFile(filepath.Join(dir, path), []byte(content), 0600); err != nil {
					t.Fatal(err)
				}
			}
			command := exec.Command("go", "test", "-count=1", ".")
			command.Dir = dir
			command.Env = append(os.Environ(), "GOWORK=off")
			output, err := command.CombinedOutput()
			if (err == nil) != tc.pass {
				t.Fatalf("generated test pass=%v want %v\n%s", err == nil, tc.pass, output)
			}
		})
	}
}
