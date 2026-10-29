package courses

import "testing"

func TestPythonCatalog(t *testing.T) {
	if len(PythonUnitOrder) != 694 || len(PythonUnitSlugs) != 694 {
		t.Fatalf("catalog size: order=%d set=%d", len(PythonUnitOrder), len(PythonUnitSlugs))
	}
	if PythonUnitOrder[0] != "python-first-steps-91a4eac53" || PythonUnitOrder[len(PythonUnitOrder)-1] != "python-capstone-03-task-automation-system-a351ff95b" {
		t.Fatalf("unexpected sequence boundaries: %q … %q", PythonUnitOrder[0], PythonUnitOrder[len(PythonUnitOrder)-1])
	}
}
