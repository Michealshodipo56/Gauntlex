package httpserver

import (
	"github.com/Michealshodipo56/gauntlex/backend/internal/courses"
	"github.com/Michealshodipo56/gauntlex/backend/internal/curriculum"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"strings"
)

func (s *Server) trustedTaskContext(subject store.Subject) (curriculum.TrustedContext, error) {
	if strings.HasPrefix(subject.Slug, "python-") {
		brief, err := courses.PythonBrief(subject.Slug)
		return curriculum.TrustedContext{Brief: brief, Audit: "Assess the learner's actual Python implementation against this challenge's requirements, examples and edge cases. Match the question difficulty to the brief; for introductory tasks ask about the concepts used rather than advanced complexity analysis."}, err
	}
	return s.curriculum.ReadContext(subject)
}
