package httpserver

import (
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/courses"
	"github.com/Michealshodipo56/gauntlex/backend/internal/curriculum"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

func (s *Server) trustedTaskContext(subject store.Subject) (curriculum.TrustedContext, error) {
	switch {
	case strings.HasPrefix(subject.Slug, "python-"):
		brief, err := courses.PythonBrief(subject.Slug)
		return curriculum.TrustedContext{Brief: brief, Audit: "Assess the learner's actual Python implementation against this challenge's requirements, examples and edge cases. Match the question difficulty to the brief; for introductory tasks ask about the concepts used rather than advanced complexity analysis."}, err
	case strings.HasPrefix(subject.Slug, "shell-"):
		brief, err := courses.ShellBrief(subject.Slug)
		return curriculum.TrustedContext{Brief: brief, Audit: "Assess the learner's actual Bash script against this task's requirements, quoting, exit statuses and error handling. Ask about the commands, options and shell features they chose and what happens with spaces, empty input or missing files where relevant. Match the question difficulty to the brief; for early terminal tasks ask about the commands used rather than advanced scripting design."}, err
	}
	return s.curriculum.ReadContext(subject)
}
