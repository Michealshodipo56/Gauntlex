package courses

import "testing"

func TestTypeScriptCatalogMatchesAuthoredSequence(t *testing.T) {
	if len(TypeScriptUnitOrder) != 427 || len(TypeScriptUnitSlugs) != 427 {
		t.Fatalf("catalog size: order=%d set=%d", len(TypeScriptUnitOrder), len(TypeScriptUnitSlugs))
	}
	if TypeScriptUnitOrder[0] != "typescript-b1-1" || TypeScriptUnitOrder[len(TypeScriptUnitOrder)-1] != "typescript-c31997" {
		t.Fatalf("unexpected sequence boundaries: %q … %q", TypeScriptUnitOrder[0], TypeScriptUnitOrder[len(TypeScriptUnitOrder)-1])
	}
}
