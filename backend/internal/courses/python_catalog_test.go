package courses

import "testing"

func TestPythonCatalog(t *testing.T) {
	if len(PythonUnitOrder) != 409 || len(PythonUnitSlugs) != 409 {
		t.Fatalf("catalog size: order=%d set=%d", len(PythonUnitOrder), len(PythonUnitSlugs))
	}
	if PythonUnitOrder[0] != "python-001-hello" || PythonUnitOrder[len(PythonUnitOrder)-1] != "python-409-markdown-link-checker" {
		t.Fatalf("unexpected sequence boundaries: %q … %q", PythonUnitOrder[0], PythonUnitOrder[len(PythonUnitOrder)-1])
	}
}
