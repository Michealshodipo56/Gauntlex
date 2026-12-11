package guide

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func TestPlatformRetrievalRanksExpectedArticles(t *testing.T) {
	for query, want := range map[string]string{
		"Who assesses submissions and when does the next task unlock?": "Evaluation, audits and unlocks",
		"How can I switch course?":                                     "Select or switch learning paths",
		"Where can I see what did I finish?":                           "Progress and completion states",
		"What happens to shell variables?":                             "Shell workspace",
		"Does the Playground run snippets?":                            "Playground",
		"How do I open my notebook?":                                   "Notebook, settings and notifications",
	} {
		t.Run(query, func(t *testing.T) {
			got := Retrieve(query)
			if len(got) == 0 || got[0].Title != want || len(got) > 3 {
				t.Fatalf("got %+v, first should be %q", got, want)
			}
		})
	}
	if got := Retrieve("why do zebras have stripes?"); len(got) != 0 {
		t.Fatalf("unexpected topics: %+v", got)
	}
	for _, article := range articles {
		if !strings.HasPrefix(article.Path, "/") || len(article.Content) > 1000 || len(article.Terms) == 0 {
			t.Fatalf("invalid reference %q", article.Title)
		}
	}
}

func TestTruncatePreservesUTF8(t *testing.T) {
	if got := Truncate("a£z", 2); got != "a" || !utf8.ValidString(got) {
		t.Fatalf("%q", got)
	}
}
