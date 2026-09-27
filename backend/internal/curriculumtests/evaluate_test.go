package curriculumtests

import "testing"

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
