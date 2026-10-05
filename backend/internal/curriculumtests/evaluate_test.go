package curriculumtests

import (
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
