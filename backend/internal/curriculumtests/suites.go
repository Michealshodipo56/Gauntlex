package curriculumtests

import (
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

type caseSpec struct {
	Stdin    string
	Args     []string
	Expected string
}

type suite struct {
	Kind        string // stdout | go_test | js_test | py_test
	Expected    string
	ExactOutput bool
	Cases       []caseSpec
	TestFile    string
}

func suiteFor(slug string) (suite, bool) {
	item, ok := catalog[slug]
	return item, ok
}

// Fixed-output introductory programs must match the authored stdout bytes,
// including an explicitly required (or explicitly forbidden) line terminator.
// Extra command-line arguments must not change their fixed output.
func exactStdout(expected string) suite {
	return suite{Kind: "stdout", ExactOutput: true, Cases: []caseSpec{
		{Expected: expected},
		{Args: []string{"a", "b"}, Expected: expected},
		{Args: []string{"a", "b", "c"}, Expected: expected},
	}}
}

var catalog = map[string]suite{
	"hello":                exactStdout("Hello World!\n"),
	"displayp":             exactStdout("P\n"),
	"displays":             exactStdout("S\n"),
	"only1":                exactStdout("1"),
	"onlya":                exactStdout("a"),
	"onlyb":                exactStdout("B"),
	"onlyf":                exactStdout("f"),
	"onlyz":                exactStdout("z"),
	"printalphabet":        exactStdout("abcdefghijklmnopqrstuvwxyz\n"),
	"printreversealphabet": exactStdout("zyxwvutsrqponmlkjihgfedcba\n"),
	"printnbr": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "bytes"
import "io"
import "os"
import "testing"

func TestPrintNbr(t *testing.T) {
	got := capture(func() { PrintNbr(42) })
	if got != "42" {
		t.Fatalf("PrintNbr(42) = %q", got)
	}
	got = capture(func() { PrintNbr(0) })
	if got != "0" {
		t.Fatalf("PrintNbr(0) = %q", got)
	}
	got = capture(func() { PrintNbr(-123) })
	if got != "-123" {
		t.Fatalf("PrintNbr(-123) = %q", got)
	}
}

func capture(fn func()) string {
	r, w, _ := os.Pipe()
	old := os.Stdout
	os.Stdout = w
	fn()
	_ = w.Close()
	os.Stdout = old
	var buf bytes.Buffer
	_, _ = io.Copy(&buf, r)
	return buf.String()
}
`},
	"printstr": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "bytes"
import "io"
import "os"
import "testing"

func TestPrintStr(t *testing.T) {
	r, w, _ := os.Pipe()
	old := os.Stdout
	os.Stdout = w
	PrintStr("Hello")
	_ = w.Close()
	os.Stdout = old
	var buf bytes.Buffer
	_, _ = io.Copy(&buf, r)
	if buf.String() != "Hello" {
		t.Fatalf("PrintStr(Hello) = %q", buf.String())
	}
}
`},
	"strlen": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestStrLen(t *testing.T) {
	if StrLen("Hello!") != 6 {
		t.Fatalf("StrLen(Hello!) = %d", StrLen("Hello!"))
	}
	if StrLen("") != 0 {
		t.Fatalf("StrLen empty = %d", StrLen(""))
	}
}
`},
	"swap": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestSwap(t *testing.T) {
	a, b := 2, 7
	Swap(&a, &b)
	if a != 7 || b != 2 {
		t.Fatalf("Swap = %d, %d", a, b)
	}
}
`},
	"divmod": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestDivmod(t *testing.T) {
	var div, mod int
	Divmod(13, 5, &div, &mod)
	if div != 2 || mod != 3 {
		t.Fatalf("Divmod(13,5) = %d, %d", div, mod)
	}
}
`},
	"iterativefactorial": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestIterativeFactorial(t *testing.T) {
	if IterativeFactorial(5) != 120 {
		t.Fatalf("got %d", IterativeFactorial(5))
	}
	if IterativeFactorial(0) != 1 {
		t.Fatalf("0! = %d", IterativeFactorial(0))
	}
}
`},
	"recursivefactorial": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestRecursiveFactorial(t *testing.T) {
	if RecursiveFactorial(4) != 24 {
		t.Fatalf("got %d", RecursiveFactorial(4))
	}
	if RecursiveFactorial(0) != 1 {
		t.Fatalf("0! = %d", RecursiveFactorial(0))
	}
}
`},
	"fibonacci": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestFibonacci(t *testing.T) {
	if Fibonacci(0) != 0 || Fibonacci(1) != 1 || Fibonacci(7) != 13 {
		t.Fatalf("Fibonacci sequence mismatch: %d %d %d", Fibonacci(0), Fibonacci(1), Fibonacci(7))
	}
}
`},
	"isprime": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestIsPrime(t *testing.T) {
	if !IsPrime(7) || IsPrime(4) || IsPrime(1) {
		t.Fatalf("IsPrime failed for 7/4/1")
	}
}
`},
	"printif": {Kind: "go_test", TestFile: `package ` + "{{pkg}}" + `
import "testing"

func TestPrintIf(t *testing.T) {
	cases := []struct{ input, expected string }{
		{"abcdefz", "G\n"}, {"abc", "G\n"}, {"", "G\n"}, {"14", "Invalid Input\n"},
	}
	for _, item := range cases {
		if got := PrintIf(item.input); got != item.expected {
			t.Fatalf("PrintIf(%q) = %q", item.input, got)
		}
	}
}
`},
	"displayfirstparam": {Kind: "stdout", Cases: []caseSpec{
		{Args: []string{"gauntlex", "extra"}, Expected: "gauntlex"},
		{Args: nil, Expected: ""},
	}},
	"displaylastparam": {Kind: "stdout", Cases: []caseSpec{
		{Args: []string{"one", "two", "last"}, Expected: "last"},
		{Args: nil, Expected: ""},
	}},
	"printparams": {Kind: "stdout", Cases: []caseSpec{
		{Args: []string{"a", "b"}, Expected: "a\nb"},
		{Args: nil, Expected: ""},
	}},
}

var starterMarkers = []string{
	"Write your solution here",
	"Hello, Gauntlex!",
	"Write your code here",
}

func looksLikeStarter(files map[string]string) bool {
	joined := strings.Builder{}
	for _, content := range files {
		joined.WriteString(content)
		joined.WriteByte('\n')
	}
	text := joined.String()
	hits := 0
	for _, marker := range starterMarkers {
		if strings.Contains(text, marker) {
			hits++
		}
	}
	return hits >= 1 && len(strings.TrimSpace(text)) < 1200
}

func languageOf(value string) sandbox.Language {
	switch strings.ToLower(value) {
	case "go":
		return sandbox.LanguageGo
	case "javascript", "js", "web":
		return sandbox.LanguageJavaScript
	case "typescript":
		return sandbox.LanguageTypeScript
	case "python":
		return sandbox.LanguagePython
	case "rust":
		return sandbox.LanguageRust
	case "shell":
		return sandbox.LanguageShell
	case "c":
		return sandbox.LanguageC
	case "cpp", "c++":
		return sandbox.LanguageCPP
	case "java":
		return sandbox.LanguageJava
	case "ruby":
		return sandbox.LanguageRuby
	case "php":
		return sandbox.LanguagePHP
	case "lua":
		return sandbox.LanguageLua
	case "perl":
		return sandbox.LanguagePerl
	case "sql":
		return sandbox.LanguageSQL
	default:
		return sandbox.LanguageGo
	}
}

func packageName(files map[string]string) string {
	for _, content := range files {
		for _, line := range strings.Split(content, "\n") {
			line = strings.TrimSpace(line)
			if strings.HasPrefix(line, "package ") {
				name := strings.TrimSpace(strings.TrimPrefix(line, "package "))
				name = strings.TrimSpace(strings.Split(name, "//")[0])
				if name != "" {
					return name
				}
			}
		}
	}
	return "main"
}

func normalize(value string) string {
	return strings.TrimRight(strings.ReplaceAll(value, "\r\n", "\n"), "\n")
}
