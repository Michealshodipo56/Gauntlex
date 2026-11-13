package store

import "testing"

func TestSyncCourseCatalogRepairsMissingUnit(t *testing.T) {
	st, ctx := integrationStore(t)
	if _, err := st.pool.Exec(ctx, `DELETE FROM course_units WHERE course_id='python'`); err != nil {
		t.Fatal(err)
	}
	if _, err := st.SubjectBySlug(ctx, "python-001-hello"); err == nil {
		t.Fatal("missing Python unit unexpectedly resolved")
	}
	seed := []CourseUnitSeed{{
		Slug: "python-001-hello", SourceID: "001", Title: "First Signal",
		ModuleNumber: 1, OrderIndex: 1, SourceKind: "local", SourceURL: "pinned-source",
	}}
	if err := st.SyncCourseCatalog(ctx, "python", "python-repair-test", seed); err != nil {
		t.Fatal(err)
	}
	subject, err := st.SubjectBySlug(ctx, "python-001-hello")
	if err != nil || subject.Title != "First Signal" || subject.OrderIndex != 1 {
		t.Fatalf("repaired subject = %#v, %v", subject, err)
	}
}
