package courses

import "testing"

func TestPythonCatalog(t *testing.T) {
	if len(PythonCatalog) != 409 || len(PythonUnitOrder) != 409 || len(PythonUnitSlugs) != 409 {
		t.Fatalf("catalog size: catalog=%d order=%d set=%d", len(PythonCatalog), len(PythonUnitOrder), len(PythonUnitSlugs))
	}
	if PythonUnitOrder[0] != "python-001-hello" || PythonUnitOrder[len(PythonUnitOrder)-1] != "python-409-markdown-link-checker" {
		t.Fatalf("unexpected sequence boundaries: %q … %q", PythonUnitOrder[0], PythonUnitOrder[len(PythonUnitOrder)-1])
	}
	first := PythonCatalog[0]
	if first.Slug != PythonUnitOrder[0] || first.SourceID != "001" || first.Title != "First Signal" || first.ModuleNumber != 1 || first.OrderIndex != 1 {
		t.Fatalf("unexpected first catalog unit: %#v", first)
	}
}
