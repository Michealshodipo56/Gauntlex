package store

import (
	"slices"
	"testing"
)

func TestGuideProgressUsesOwnedUnlockedAndCompletedTasks(t *testing.T) {
	st, ctx := integrationStore(t)
	for _, user := range []string{"guide-owner", "guide-other"} {
		if err := st.SelectLearningPath(ctx, user, "typescript", "", "", ""); err != nil {
			t.Fatal(err)
		}
	}
	if err := st.EnsureUserInitialized(ctx, "guide-owner"); err != nil {
		t.Fatal(err)
	}
	otherSlug := "typescript-b1-4"
	ownerSlug := "typescript-b1-1"
	if _, err := st.pool.Exec(ctx, `
		INSERT INTO user_course_progress(user_id,course_id,unit_slug,status,completed_at)
		VALUES('guide-other','typescript',$1,'completed',now())
	`, otherSlug); err != nil {
		t.Fatal(err)
	}
	rows, err := st.GuideProgress(ctx, "guide-owner", "did I finish "+otherSlug, ownerSlug)
	if err != nil {
		t.Fatal(err)
	}
	if len(rows) != 2 {
		t.Fatalf("expected current Core and TypeScript records, got %+v", rows)
	}
	if !slices.ContainsFunc(rows, func(row GuideTaskProgress) bool { return row.Slug == ownerSlug && row.Status == "current" }) {
		t.Fatalf("opened TypeScript context missing: %+v", rows)
	}
	if slices.ContainsFunc(rows, func(row GuideTaskProgress) bool { return row.Slug == otherSlug }) {
		t.Fatal("other learner's completed task appeared in prompt")
	}
	if title, err := st.GuideTypeScriptUnit(ctx, "guide-owner", ownerSlug); err != nil || title == "" {
		t.Fatalf("could not open unit: %q %v", title, err)
	}
	if _, err := st.GuideTypeScriptUnit(ctx, "guide-owner", otherSlug); err == nil {
		t.Fatal("locked TypeScript unit exposed")
	}
	if err := st.RecordCourseUnitCheck(ctx, "guide-owner", "typescript", ownerSlug, true); err != nil {
		t.Fatal(err)
	}
	if err := st.CompleteCourseUnit(ctx, "guide-owner", "typescript", ownerSlug); err != nil {
		t.Fatal(err)
	}
	rows, err = st.GuideProgress(ctx, "guide-owner", "what did I finish in TypeScript?", "")
	if err != nil || !slices.ContainsFunc(rows, func(row GuideTaskProgress) bool { return row.Slug == ownerSlug && row.Status == "completed" }) {
		t.Fatalf("completion was not reflected: %+v %v", rows, err)
	}
}
