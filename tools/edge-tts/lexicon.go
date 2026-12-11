package main

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

func parseLexiconWords(raw string) []string {
	seen := make(map[string]struct{})
	words := make([]string, 0)
	for _, rawLine := range strings.Split(raw, "\n") {
		line := strings.TrimSpace(rawLine)
		if line == "" {
			continue
		}
		parts := strings.Split(line, "|")
		if len(parts) < 3 {
			continue
		}
		word := strings.ToLower(strings.TrimSpace(parts[0]))
		if word == "" {
			continue
		}
		if _, exists := seen[word]; exists {
			continue
		}
		seen[word] = struct{}{}
		words = append(words, word)
	}
	sort.Strings(words)
	return words
}

func loadLexiconWords(root, level string) ([]string, error) {
	filesByLevel := map[string][]string{
		"basic":        {"basic.ts", "basicExpansion.ts"},
		"intermediate": {"intermediate.ts", "intermediateExpansion.ts"},
		"advanced":     {"advanced.ts", "advancedExpansion.ts"},
		"all": {
			"basic.ts", "basicExpansion.ts",
			"intermediate.ts", "intermediateExpansion.ts",
			"advanced.ts", "advancedExpansion.ts",
		},
	}
	files, ok := filesByLevel[level]
	if !ok {
		return nil, fmt.Errorf("nível inválido %q: use basic, intermediate, advanced ou all", level)
	}

	seen := make(map[string]struct{})
	all := make([]string, 0)
	for _, name := range files {
		content, err := os.ReadFile(filepath.Join(root, "src", "data", "lexicon", name))
		if err != nil {
			return nil, fmt.Errorf("ler léxico %s: %w", name, err)
		}
		for _, word := range parseLexiconWords(string(content)) {
			if _, exists := seen[word]; exists {
				continue
			}
			seen[word] = struct{}{}
			all = append(all, word)
		}
	}
	sort.Strings(all)
	return all, nil
}
