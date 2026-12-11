// Package guide retrieves learner-facing Gauntlex documentation for the AI Guide.
package guide

import (
	_ "embed"
	"encoding/json"
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"
)

type Article struct {
	Title   string   `json:"title"`
	Path    string   `json:"path"`
	Terms   []string `json:"terms,omitempty"`
	Content string   `json:"content"`
}

//go:embed knowledge.json
var rawKnowledge []byte

var articles = func() []Article {
	var result []Article
	if err := json.Unmarshal(rawKnowledge, &result); err != nil {
		panic("invalid Guide knowledge: " + err.Error())
	}
	return result
}()

func tokens(s string) []string {
	return strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
}

var stop = map[string]bool{
	"the": true, "a": true, "an": true, "my": true, "i": true, "it": true, "is": true, "to": true, "do": true, "can": true, "and": true,
	"in": true, "with": true, "how": true, "for": true, "of": true, "what": true, "on": true, "me": true, "at": true, "does": true,
	"have": true, "open": true, "should": true, "current": true, "did": true, "where": true, "gauntlex": true, "task": true, "tasks": true, "challenge": true, "that": true, "this": true, "about": true, "you": true, "are": true,
}

// Retrieve uses a weighted sparse index over curated titles and query aliases.
// The limit and query length cap keep the prompt and matching cost bounded.
func Retrieve(query string) []Article {
	query = Truncate(query, 2000)
	words := tokens(query)
	normalized := " " + strings.Join(words, " ") + " "
	terms := map[string]bool{}
	for _, word := range words {
		if !stop[word] {
			terms[word] = true
		}
	}
	type ranked struct {
		article Article
		score   int
	}
	var matches []ranked
	for _, article := range articles {
		aliases := map[string]bool{}
		score := 0
		for _, alias := range article.Terms {
			pieces := tokens(alias)
			if len(pieces) > 1 && strings.Contains(normalized, " "+strings.Join(pieces, " ")+" ") {
				score += 6
			}
			for _, word := range pieces {
				aliases[word] = true
			}
		}
		for word := range terms {
			if aliases[word] {
				score += 2
			}
		}
		if score > 0 {
			matches = append(matches, ranked{article, score})
		}
	}
	sort.SliceStable(matches, func(i, j int) bool { return matches[i].score > matches[j].score })
	result := make([]Article, 0, 3)
	for _, match := range matches {
		result = append(result, match.article)
		if len(result) == 3 {
			break
		}
	}
	return result
}

func Truncate(value string, n int) string {
	if len(value) <= n {
		return value
	}
	for n > 0 && !utf8.RuneStart(value[n]) {
		n--
	}
	return value[:n]
}
