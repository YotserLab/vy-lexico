package main

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestParseLexiconWordsExtractsDedupesAndSorts(t *testing.T) {
	raw := "export const BASIC_LEXICON_RAW = `\n" +
		"zebra|zebra|n\n" +
		"abate|diminuir|v\n" +
		"abate|duplicado|v\n" +
		"\n" +
		"abhor|detestar|v\n" +
		"`\n"

	got := parseLexiconWords(raw)
	want := []string{"abate", "abhor", "zebra"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("parseLexiconWords() = %#v, want %#v", got, want)
	}
}

func TestLoadLexiconWordsReadsLevelFiles(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "src", "data", "lexicon")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	files := map[string]string{
		"basic.ts":                 "export const BASIC_LEXICON_RAW = `\nzebra|zebra|n\n`\n",
		"basicExpansion.ts":        "export const BASIC_LEXICON_EXPANSION_RAW = `\nabate|diminuir|v\n`\n",
		"intermediate.ts":          "export const INTERMEDIATE_LEXICON_RAW = `\nintermediate|intermediário|adj\n`\n",
		"intermediateExpansion.ts": "export const INTERMEDIATE_LEXICON_EXPANSION_RAW = `\n`\n",
		"advanced.ts":              "export const ADVANCED_LEXICON_RAW = `\nadvanced|avançado|adj\n`\n",
		"advancedExpansion.ts":     "export const ADVANCED_LEXICON_EXPANSION_RAW = `\n`\n",
	}
	for name, content := range files {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	got, err := loadLexiconWords(root, "basic")
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"abate", "zebra"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("loadLexiconWords(basic) = %#v, want %#v", got, want)
	}

	all, err := loadLexiconWords(root, "all")
	if err != nil {
		t.Fatal(err)
	}
	wantAll := []string{"abate", "advanced", "intermediate", "zebra"}
	if !reflect.DeepEqual(all, wantAll) {
		t.Fatalf("loadLexiconWords(all) = %#v, want %#v", all, wantAll)
	}
}
