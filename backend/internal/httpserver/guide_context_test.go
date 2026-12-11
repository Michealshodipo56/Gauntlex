package httpserver

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Michealshodipo56/gauntlex/backend/internal/ai"
)

type captureGuide struct{ prompt string }

func (c *captureGuide) Complete(_ context.Context, request ai.CompleteRequest) (*ai.CompleteResponse, error) {
	c.prompt = request.Messages[0].Content
	return &ai.CompleteResponse{Content: "Try a small example."}, nil
}

func TestPlaygroundGuideRetrievesPlatformFactsWithoutReadingCourseData(t *testing.T) {
	c := &captureGuide{}
	s := &Server{ai: c}
	rr := httptest.NewRecorder()
	r := httptest.NewRequest(http.MethodPost, "/api/guide", strings.NewReader(`{"message":"What is the difference between Playground and a task?","mode":"playground","subjectSlug":"python-example"}`))
	r = r.WithContext(context.WithValue(r.Context(), userIDContextKey, "owner"))
	s.handleGuide(rr, r)
	if rr.Code != 200 {
		t.Fatalf("%d %s", rr.Code, rr.Body.String())
	}
	for _, phrase := range []string{`"platformReferences":[{`, `"path":"/playground"`, `"progressAvailable":false`, "Never give complete or runnable task solutions"} {
		if !strings.Contains(c.prompt, phrase) {
			t.Fatalf("system context missing %s", phrase)
		}
	}
	if strings.Contains(c.prompt, "openedTask") || strings.Contains(c.prompt, "python-example") {
		t.Fatal("playground attached curriculum context")
	}
}

func TestGuideQuestionExcludesWorkspaceDump(t *testing.T) {
	got := guideQuestion("Where is the progress page?\n\nHere is my current workspace:\nshell variables")
	if got != "Where is the progress page?" {
		t.Fatalf("%q", got)
	}
}
