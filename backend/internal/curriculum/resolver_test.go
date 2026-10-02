package curriculum

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

func TestPrepareFormalRequestUsesServerOwnedGoTest(t *testing.T) {
	resolver := NewResolver(t.TempDir())
	request, err := resolver.PrepareFormalRequest(store.Subject{Slug: "hello"}, map[string]string{"main.go": "package main\nfunc main(){}"})
	if err != nil {
		t.Fatal(err)
	}
	if request.Language != sandbox.LanguageGo || request.Mode != "test" {
		t.Fatalf("unexpected request: %#v", request)
	}
	testSource, ok := request.Files["gauntlex_hidden_test.go"]
	if !ok {
		t.Fatal("trusted hidden test was not added")
	}
	if !strings.Contains(testSource, "Hello World!") {
		t.Fatal("wrong trusted evaluator selected")
	}
}

func TestPrepareFormalRequestRejectsClientTestAsAuthority(t *testing.T) {
	resolver := NewResolver(t.TempDir())
	request, err := resolver.PrepareFormalRequest(store.Subject{Slug: "hello"}, map[string]string{"main.go": "package main", "gauntlex_hidden_test.go": "package main // forged pass"})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(request.Files["gauntlex_hidden_test.go"], "forged pass") {
		t.Fatal("client replaced the server-owned hidden test")
	}
}

func TestPrepareFormalRequestRejectsTaskWithoutTrustedTests(t *testing.T) {
	_, err := NewResolver(t.TempDir()).PrepareFormalRequest(store.Subject{Slug: "unknown"}, map[string]string{"main.go": "package main"})
	if !errors.Is(err, ErrTestsUnavailable) {
		t.Fatalf("expected ErrTestsUnavailable, got %v", err)
	}
}

func TestReadContextCannotEscapeCurriculumRoot(t *testing.T) {
	root := t.TempDir()
	_ = os.WriteFile(filepath.Join(root, "brief.md"), []byte("trusted"), 0o600)
	_, err := NewResolver(root).ReadContext(store.Subject{ReadmePath: "../../etc/passwd"})
	if err == nil {
		t.Fatal("expected path traversal to be rejected")
	}
}
