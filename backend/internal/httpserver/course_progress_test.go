package httpserver

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"
)

func courseProgressRequest(courseID, unitSlug string) *http.Request {
	request := httptest.NewRequest(http.MethodPost, "/api/courses/"+courseID+"/units/"+unitSlug+"/complete", nil)
	route := chi.NewRouteContext()
	route.URLParams.Add("courseID", courseID)
	route.URLParams.Add("unitSlug", unitSlug)
	ctx := context.WithValue(request.Context(), chi.RouteCtxKey, route)
	ctx = context.WithValue(ctx, userIDContextKey, "learner")
	return request.WithContext(ctx)
}

func TestCourseCompletionRejectsUnknownCatalogEntries(t *testing.T) {
	server := &Server{}
	for _, request := range []*http.Request{
		courseProgressRequest("python", "python-not-real"),
		courseProgressRequest("typescript", "typescript-not-real"),
		courseProgressRequest("ruby", "ruby-first"),
	} {
		response := httptest.NewRecorder()
		server.handleCompleteCourseUnit(response, request)
		if response.Code != http.StatusNotFound {
			t.Fatalf("got %d for %s", response.Code, request.URL.Path)
		}
	}
}
