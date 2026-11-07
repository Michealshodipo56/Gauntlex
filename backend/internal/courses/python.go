package courses

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

//go:embed python_challenges.json
var pythonChallengeJSON []byte

type pythonChallenge struct {
	Brief      string            `json:"brief"`
	Entrypoint string            `json:"entrypoint"`
	Tests      map[string]string `json:"tests"`
}

var pythonChallenges = func() map[string]pythonChallenge {
	var challenges map[string]pythonChallenge
	if err := json.Unmarshal(pythonChallengeJSON, &challenges); err != nil {
		panic(fmt.Sprintf("invalid embedded Python curriculum: %v", err))
	}
	return challenges
}()

func PythonBrief(slug string) (string, error) {
	challenge, ok := pythonChallenges[slug]
	if !ok || challenge.Brief == "" {
		return "", fmt.Errorf("unknown Python brief")
	}
	return challenge.Brief, nil
}

// PreparePythonCheck supplies the pinned package's checks, never learner-owned
// pytest configuration or test files. Preserve starter/ and tests/ layout so
// functions, CLI subprocesses and capstone fixtures use their authored paths.
func PreparePythonCheck(slug string, learnerFiles map[string]string) (sandbox.SubmitRequest, error) {
	challenge, ok := pythonChallenges[slug]
	if !ok {
		return sandbox.SubmitRequest{}, fmt.Errorf("unknown Python challenge")
	}
	files := make(map[string]string, len(learnerFiles)+len(challenge.Tests))
	for name, source := range learnerFiles {
		if name == "" || strings.Contains(name, "\\") || path.IsAbs(name) || path.Clean(name) != name || strings.HasPrefix(name, "../") || !strings.HasSuffix(name, ".py") || path.Base(name) == "conftest.py" {
			return sandbox.SubmitRequest{}, fmt.Errorf("only Python starter files may be submitted")
		}
		if strings.HasPrefix(name, "starter/") {
			files[name] = source
		} else if !strings.Contains(name, "/") {
			files["starter/"+name] = source
		} else {
			return sandbox.SubmitRequest{}, fmt.Errorf("source files must be inside starter/")
		}
	}
	if _, ok := files[challenge.Entrypoint]; !ok {
		return sandbox.SubmitRequest{}, fmt.Errorf("missing %s", path.Base(challenge.Entrypoint))
	}
	for name, source := range challenge.Tests {
		files[name] = source
	}
	request := sandbox.SubmitRequest{Language: sandbox.LanguagePython, Mode: "test", Files: files}
	if err := sandbox.ValidateRequest(request); err != nil {
		return sandbox.SubmitRequest{}, err
	}
	return request, nil
}
