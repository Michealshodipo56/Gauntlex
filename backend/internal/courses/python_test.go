package courses

import (
	"fmt"
	"path"
	"testing"
)

func TestEveryPythonChallengeHasTrustedPackageChecks(t *testing.T) {
	if len(pythonChallenges) != len(PythonUnitOrder) {
		t.Fatal("checks and catalog differ")
	}
	seen := map[string]bool{}
	for index, slug := range PythonUnitOrder {
		if seen[slug] {
			t.Fatalf("duplicate challenge %q", slug)
		}
		seen[slug] = true
		if _, ok := PythonUnitSlugs[slug]; !ok {
			t.Fatalf("missing slug %q", slug)
		}
		if len(slug) < 10 || slug[7:10] != fmt.Sprintf("%03d", index+1) {
			t.Fatalf("out-of-order slug %q", slug)
		}
		challenge := pythonChallenges[slug]
		brief, err := PythonBrief(slug)
		if err != nil || brief == "" || brief != challenge.Brief {
			t.Fatalf("missing trusted audit brief: %s", slug)
		}
		request, err := PreparePythonCheck(slug, map[string]string{path.Base(challenge.Entrypoint): "# learner source"})
		if err != nil {
			t.Fatalf("%s: %v", slug, err)
		}
		if request.Mode != "test" || request.Language != "python" {
			t.Fatalf("invalid execution mode: %+v", request)
		}
		if request.Files[challenge.Entrypoint] != "# learner source" {
			t.Fatalf("incorrect entrypoint: %s", slug)
		}
		for name, contents := range challenge.Tests {
			if contents == "" || request.Files[name] != contents {
				t.Fatalf("missing trusted checks: %s", slug)
			}
		}
	}
}

func TestPythonChecksRejectLearnerTestOverrides(t *testing.T) {
	for _, files := range []map[string]string{
		{"tests/test_main.py": "# fake checks", "main.py": "# source"},
		{"../main.py": "# source"},
		{"starter/../main.py": "# source"},
		{"conftest.py": "# override pytest", "main.py": "# source"},
		{"solution.py": "# wrong entrypoint"},
	} {
		if _, err := PreparePythonCheck("python-001-hello", files); err == nil {
			t.Fatalf("accepted invalid files: %v", files)
		}
	}
	if _, err := PreparePythonCheck("python-hello-world-3fefd876a", map[string]string{"main.py": "# source"}); err == nil {
		t.Fatal("legacy catalog accepted")
	}
}
