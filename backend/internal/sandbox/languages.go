package sandbox

import (
	"fmt"
	"strings"
)

// imageConfig describes how to invoke the sandbox image for a language.
// Images are built from sandbox/images/<language>/Dockerfile at the repo
// root (outside the Go module — they're standalone container definitions,
// not Go code) and expected to already exist on the host running the
// backend (built once via sandbox/images/build-all.sh, not built per-run).
type imageConfig struct {
	image  string
	runCmd []string
	// testCmd is run inside the container with the submission mounted at
	// /workspace/submission. Exit code 0 means the suite passed.
	testCmd []string
}

var languageImages = map[Language]imageConfig{
	LanguageGo:         {image: "gauntlex-sandbox-go:latest", runCmd: []string{"sh", "-lc", "go run *.go"}, testCmd: []string{"go", "test", "./..."}},
	LanguageJavaScript: {image: "gauntlex-sandbox-javascript:latest", runCmd: []string{"node", "main.js"}, testCmd: []string{"npm", "test", "--silent"}},
	LanguageTypeScript: {image: "gauntlex-sandbox-typescript:latest", runCmd: []string{"tsx", "main.ts"}, testCmd: []string{"sh", "-lc", "node \"$(npm root -g)/typescript/lib/tsc.js\" --strict --noEmit --skipLibCheck main.ts && tsx main.ts"}},
	LanguagePython:     {image: "gauntlex-sandbox-python:latest", runCmd: []string{"python3", "main.py"}, testCmd: []string{"python3", "-m", "pytest", "tests", "-q", "--tb=no", "-p", "no:cacheprovider"}},
	LanguageRust:       {image: "gauntlex-sandbox-rust:latest", runCmd: []string{"sh", "-lc", "rustc main.rs -o /tmp/gauntlex-app && /tmp/gauntlex-app"}, testCmd: []string{"cargo", "test"}},
	LanguageShell:      {image: "gauntlex-sandbox-shell:latest", runCmd: []string{"sh", "main.sh"}, testCmd: []string{"./run_tests.sh"}},
	LanguageC:          {image: "gauntlex-sandbox-c:latest", runCmd: []string{"sh", "-lc", "gcc -Wall -Wextra -Werror *.c -o /tmp/gauntlex-app && /tmp/gauntlex-app"}, testCmd: []string{"sh", "run_tests.sh"}},
	LanguageCPP:        {image: "gauntlex-sandbox-cpp:latest", runCmd: []string{"sh", "-lc", "g++ -Wall -Wextra -Werror *.cpp -o /tmp/gauntlex-app && /tmp/gauntlex-app"}},
	LanguageJava:       {image: "gauntlex-sandbox-java:latest", runCmd: []string{"sh", "-lc", "javac *.java && java Main"}},
	LanguageDart:       {image: "gauntlex-sandbox-dart:latest", runCmd: []string{"dart", "run", "main.dart"}},
	LanguageSolidity:   {image: "gauntlex-sandbox-solidity:latest", runCmd: []string{"solcjs", "--bin", "main.sol"}},
	LanguageHTML:       {image: "gauntlex-sandbox-html:latest", runCmd: []string{"html-validate", "main.html"}},
	LanguageCSS:        {image: "gauntlex-sandbox-css:latest", runCmd: []string{"postcss", "main.css", "--no-map"}},
	LanguageSQL:        {image: "gauntlex-sandbox-sql:latest", runCmd: []string{"sh", "-lc", "sqlite3 :memory: < main.sql"}},
	LanguageRuby:       {image: "gauntlex-sandbox-ruby:latest", runCmd: []string{"ruby", "main.rb"}},
	LanguagePHP:        {image: "gauntlex-sandbox-php:latest", runCmd: []string{"php", "main.php"}},
	LanguageLua:        {image: "gauntlex-sandbox-lua:latest", runCmd: []string{"lua5.4", "main.lua"}},
	LanguagePerl:       {image: "gauntlex-sandbox-perl:latest", runCmd: []string{"perl", "main.pl"}},
}

func configFor(lang Language) (imageConfig, error) {
	cfg, ok := languageImages[lang]
	if !ok {
		return imageConfig{}, fmt.Errorf("no sandbox image configured for language %q", lang)
	}
	return cfg, nil
}

func commandFor(cfg imageConfig, req SubmitRequest) ([]string, error) {
	command := append([]string{}, cfg.testCmd...)
	if req.Mode == "run" {
		command = append([]string{}, cfg.runCmd...)
		if req.RunFile != "" {
			command = runCommandForFile(req.Language, req.RunFile)
		}
	}
	if len(command) == 0 {
		return nil, fmt.Errorf("no %s command configured for language %q", req.Mode, req.Language)
	}
	if len(req.Args) == 0 {
		return command, nil
	}
	if len(command) >= 3 && command[0] == "sh" && command[1] == "-lc" {
		quoted := make([]string, 0, len(req.Args))
		for _, arg := range req.Args {
			quoted = append(quoted, "'"+strings.ReplaceAll(arg, "'", `'"'"'`)+"'")
		}
		command[2] = command[2] + " " + strings.Join(quoted, " ")
		return command, nil
	}
	return append(command, req.Args...), nil
}

func runCommandForFile(lang Language, file string) []string {
	switch lang {
	case LanguageGo:
		return []string{"sh", "-lc", "go run " + file}
	case LanguageJavaScript:
		return []string{"node", file}
	case LanguageTypeScript:
		return []string{"tsx", file}
	case LanguagePython:
		return []string{"python3", file}
	case LanguageShell:
		return []string{"sh", file}
	case LanguageRuby:
		return []string{"ruby", file}
	case LanguagePHP:
		return []string{"php", file}
	case LanguageLua:
		return []string{"lua5.4", file}
	case LanguagePerl:
		return []string{"perl", file}
	default:
		return []string{"sh", "-lc", "./" + file}
	}
}
