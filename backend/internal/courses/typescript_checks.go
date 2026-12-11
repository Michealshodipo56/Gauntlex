package courses

import (
	"errors"
	"regexp"
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

var ErrTypeScriptCheckUnavailable = errors.New("server-owned checks are not available for this TypeScript unit yet")

var tsComments = regexp.MustCompile(`(?m)//[^\n]*|(?s:/\*.*?\*/)`)
var tsFirstAnnotation = regexp.MustCompile(`\b(?:let|const|var)\s+username\s*:\s*string\s*=`)

// PrepareTypeScriptCheck accepts only units with a reviewed, server-owned
// contract. Running arbitrary TypeScript successfully is never a pass.
func PrepareTypeScriptCheck(slug, source string) (sandbox.SubmitRequest, error) {
	if slug != "typescript-b1-1" {
		return sandbox.SubmitRequest{}, ErrTypeScriptCheckUnavailable
	}
	if len(source) > sandbox.MaxFileBytes {
		return sandbox.SubmitRequest{}, errors.New("source file is too large")
	}
	// The source exercise contains five independent units and incomplete code
	// for later units. Only the first unit's implementation is considered.
	if index := strings.Index(source, "// --- Task 1.2"); index >= 0 {
		source = source[:index]
	}
	clean := tsComments.ReplaceAllString(source, "")
	if !tsFirstAnnotation.MatchString(clean) || regexp.MustCompile(`\bany\b`).MatchString(clean) {
		return sandbox.SubmitRequest{}, errors.New("declare username with an explicit string annotation and a value; do not use any")
	}
	const trusted = `
type __GauntlexEqual<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
const __gauntlexType: __GauntlexEqual<typeof username, string> = true;
if (typeof username !== "string" || username.trim().length === 0) throw new Error("username must hold a nonempty name");
`
	return sandbox.SubmitRequest{Language: sandbox.LanguageTypeScript, Mode: "test", Files: map[string]string{"main.ts": source + "\n" + trusted}}, nil
}
