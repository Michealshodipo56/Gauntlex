package store

import "testing"

func TestLeaderboardRespectsProgressPrivacyAndFocusedCourseCompletion(t *testing.T) {
	st, ctx := integrationStore(t)
	const first = "typescript-b1-1"
	for _, user := range []string{"visible", "hidden", "private"} {
		if err := st.SelectLearningPath(ctx, user, "typescript", "", "", ""); err != nil {
			t.Fatal(err)
		}
		if err := st.RecordCourseUnitCheck(ctx, user, "typescript", first, true); err != nil {
			t.Fatal(err)
		}
		if err := st.CompleteCourseUnit(ctx, user, "typescript", first); err != nil {
			t.Fatal(err)
		}
		p := Profile{UserID: user, Username: user, DisplayName: user, PublicProfile: user != "private", ShowProgress: user != "hidden"}
		if err := st.SaveProfile(ctx, p); err != nil {
			t.Fatal(err)
		}
	}
	rows, rank, err := st.Leaderboard(ctx, "visible")
	if err != nil || len(rows) != 1 || rank != 1 || rows[0].UserID != "visible" || rows[0].Completed != 1 || rows[0].XP != 25 {
		t.Fatalf("leaderboard rows=%+v rank=%d err=%v", rows, rank, err)
	}
}
