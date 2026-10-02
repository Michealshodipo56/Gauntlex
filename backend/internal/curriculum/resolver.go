package curriculum

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

var ErrTestsUnavailable = errors.New("formal tests are not available for this task")

type Resolver struct{ Root string }

type TrustedContext struct {
	Brief string
	Audit string
}

func NewResolver(root string) *Resolver { return &Resolver{Root: filepath.Clean(root)} }

func (r *Resolver) ReadContext(subject store.Subject) (TrustedContext, error) {
	brief, err := r.readTrusted(subject.ReadmePath)
	if err != nil {
		return TrustedContext{}, err
	}
	audit := ""
	if subject.AuditPath != "" {
		audit, err = r.readTrusted(subject.AuditPath)
		if err != nil && !errors.Is(err, os.ErrNotExist) {
			return TrustedContext{}, err
		}
	}
	return TrustedContext{Brief: brief, Audit: audit}, nil
}

func (r *Resolver) readTrusted(repoPath string) (string, error) {
	rel := strings.TrimPrefix(filepath.ToSlash(repoPath), "01/")
	if rel == repoPath || strings.Contains(rel, "..") {
		return "", fmt.Errorf("invalid trusted curriculum path")
	}
	path := filepath.Join(r.Root, filepath.FromSlash(rel))
	root, _ := filepath.Abs(r.Root)
	abs, _ := filepath.Abs(path)
	if abs != root && !strings.HasPrefix(abs, root+string(filepath.Separator)) {
		return "", fmt.Errorf("curriculum path escapes root")
	}
	content, err := os.ReadFile(abs)
	if err != nil {
		return "", err
	}
	return string(content), nil
}

var goOutputTests = map[string]string{
	"hello":                "Hello World!\n",
	"displayp":             "P\n",
	"displays":             "S\n",
	"only1":                "1\n",
	"onlya":                "a\n",
	"onlyb":                "b\n",
	"onlyf":                "f\n",
	"onlyz":                "z\n",
	"printalphabet":        "abcdefghijklmnopqrstuvwxyz\n",
	"printreversealphabet": "zyxwvutsrqponmlkjihgfedcba\n",
}

// PrepareFormalRequest merges learner files with tests selected exclusively
// from trusted curriculum data. No test source or expected value is returned
// to the browser.
func (r *Resolver) PrepareFormalRequest(subject store.Subject, learnerFiles map[string]string) (sandbox.SubmitRequest, error) {
	if expected, ok := goOutputTests[subject.Slug]; ok {
		files := cloneFiles(learnerFiles)
		files["gauntlex_hidden_test.go"] = goOutputTest(expected)
		files["go.mod"] = "module gauntlex/submission\n\ngo 1.26\n"
		return sandbox.SubmitRequest{Language: sandbox.LanguageGo, Mode: "test", Files: files}, nil
	}

	testPath, kind := r.javascriptTest(subject.Slug)
	if testPath != "" {
		test, err := os.ReadFile(testPath)
		if err != nil {
			return sandbox.SubmitRequest{}, err
		}
		if kind == "module" && (strings.HasPrefix(strings.TrimSpace(string(test)), "import ") || strings.Contains(string(test), "\nimport ")) {
			return sandbox.SubmitRequest{}, ErrTestsUnavailable
		}
		files := cloneFiles(learnerFiles)
		files["gauntlex_hidden_test.data"] = string(test)
		files["gauntlex_test_runner.mjs"] = javascriptRunner(kind)
		files["package.json"] = `{"type":"module","scripts":{"test":"node gauntlex_test_runner.mjs"}}`
		return sandbox.SubmitRequest{Language: sandbox.LanguageJavaScript, Mode: "test", Files: files}, nil
	}
	return sandbox.SubmitRequest{}, ErrTestsUnavailable
}

func (r *Resolver) javascriptTest(slug string) (string, string) {
	base := filepath.Join(r.Root, "js", "tests")
	for _, candidate := range []struct{ suffix, kind string }{{"_test.js", "module"}, {".json", "inline"}} {
		path := filepath.Join(base, slug+candidate.suffix)
		if info, err := os.Stat(path); err == nil && !info.IsDir() {
			return path, candidate.kind
		}
	}
	return "", ""
}

func cloneFiles(files map[string]string) map[string]string {
	copy := make(map[string]string, len(files)+3)
	for name, content := range files {
		copy[name] = content
	}
	return copy
}

func goOutputTest(expected string) string {
	quoted, _ := json.Marshal(expected)
	return `package main

import (
  "os/exec"
  "testing"
)

func TestGauntlexHidden(t *testing.T) {
  out, err := exec.Command("go", "run", ".").CombinedOutput()
  if err != nil { t.Fatalf("program did not run successfully") }
  if string(out) != ` + string(quoted) + ` { t.Fatalf("program output did not match the task requirements") }
}
`
}

func javascriptRunner(kind string) string {
	// The runner intentionally reports only a test number. The API stores full
	// worker output internally and sends a safe summary to learners.
	return `import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const sourceFile = fs.readdirSync('.').find(name => name.endsWith('.js') && !name.startsWith('gauntlex_'));
if (!sourceFile) throw new Error('missing JavaScript source file');
const source = fs.readFileSync(sourceFile, 'utf8');
const hidden = fs.readFileSync('gauntlex_hidden_test.data', 'utf8');
const kind = ` + fmt.Sprintf("%q", kind) + `;
const tools = { eq:(a,b)=>(assert.deepEqual(a,b),true), fail:fn=>{try{fn();return false}catch{return true}}, wait:ms=>new Promise(r=>setTimeout(r,ms)), between:(a,b)=>Math.floor(Math.random()*(b-a)+a), upperFirst:s=>s[0].toUpperCase()+s.slice(1) };
if (kind === 'inline') {
  for (const item of JSON.parse(hidden)) {
    const parts = item.code.split('// Your code');
    const code = parts.length === 2 ? parts[0] + '\n' + source + '\n' + parts[1] : source + '\n' + item.code;
    vm.runInNewContext(code, { console, ...tools }, { timeout: 3000 });
  }
} else {
  const testCode = hidden.replace(/export\s+const\s+/g, 'const ');
  const script = source + '\n' + testCode + '\n;globalThis.__tests=tests;globalThis.__setup=typeof setup === "undefined" ? null : setup';
  const context = { console, ...tools };
  vm.runInNewContext(script, context, { timeout: 3000 });
  tools.ctx = context.__setup ? (await context.__setup(tools) || {}) : {};
  for (let i=0;i<context.__tests.length;i++) {
    const result = await context.__tests[i](tools);
    if (!result) throw new Error('hidden test '+(i+1)+' failed');
  }
}
console.log('Formal tests passed');
`
}
