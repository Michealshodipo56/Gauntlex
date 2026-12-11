package courses

import (
	"errors"
	"strings"
	"testing"
)

func TestFirstTypeScriptUnitUsesTrustedTypeAndValueChecks(t *testing.T) {
	starter := "export {};\n// --- Task 1.1 ---\n// TODO: your code here\n// --- Task 1.2 ---\nconst birthYear = 2000;"
	for _, source := range []string{starter, "// let username: string = 'Ada';", "let username = 'Ada';", "let username: any = 'Ada';"} {
		if _, err := PrepareTypeScriptCheck("typescript-b1-1", source); err == nil {
			t.Fatalf("accepted unverified source %q", source)
		}
	}
	request, err := PrepareTypeScriptCheck("typescript-b1-1", strings.Replace(starter, "// TODO: your code here", "let username: string = 'Ada';", 1))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(request.Files["main.ts"], "birthYear") || !strings.Contains(request.Files["main.ts"], "__GauntlexEqual<typeof username, string>") || request.Mode != "test" {
		t.Fatal("check did not isolate the current task and append trusted assertions")
	}
	if _, err = PrepareTypeScriptCheck("typescript-b1-2", "let username: string = 'Ada';"); !errors.Is(err, ErrTypeScriptCheckUnavailable) {
		t.Fatalf("unchecked unit must fail closed: %v", err)
	}
}
