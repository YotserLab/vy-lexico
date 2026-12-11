package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestNormalizeRatePercentAcceptsMultiplierAndPercent(t *testing.T) {
	tests := map[string]int{
		"0.95": -5,
		"1.1":  10,
		"-5%":  -5,
		"+12%": 12,
		"bad":  -5,
		"2":    2,
	}
	for input, want := range tests {
		if got := normalizeRatePercent(input); got != want {
			t.Errorf("normalizeRatePercent(%q) = %d, want %d", input, got, want)
		}
	}
}

func TestFormatSSMLRate(t *testing.T) {
	if got := formatSSMLRate(-5); got != "-5%" {
		t.Fatalf("formatSSMLRate(-5) = %q", got)
	}
	if got := formatSSMLRate(12); got != "+12%" {
		t.Fatalf("formatSSMLRate(12) = %q", got)
	}
}

func TestFindProjectRootWalksUpwards(t *testing.T) {
	root := t.TempDir()
	nested := filepath.Join(root, "tools", "edge-tts")
	if err := os.MkdirAll(filepath.Join(root, "src", "data", "lexicon"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(nested, 0o755); err != nil {
		t.Fatal(err)
	}
	got, err := findProjectRoot(nested)
	if err != nil {
		t.Fatal(err)
	}
	if got != root {
		t.Fatalf("findProjectRoot() = %q, want %q", got, root)
	}
}

func TestWriteSpriteOutputsWritesMP3AndManifest(t *testing.T) {
	out := t.TempDir()
	manifest := spriteManifest{
		Audio: "basic-001.mp3",
		Voice: "en-US-AvaMultilingualNeural",
		Rate:  "-5%",
		Clips: []spriteClip{{Word: "abate", Start: 0.1, End: 0.5}},
	}
	audioPath, manifestPath, err := writeSpriteOutputs(out, "basic-001", []byte{1, 2, 3}, manifest)
	if err != nil {
		t.Fatal(err)
	}
	audio, err := os.ReadFile(audioPath)
	if err != nil {
		t.Fatal(err)
	}
	if len(audio) != 3 || audio[0] != 1 {
		t.Fatalf("audio bytes wrong: %#v", audio)
	}
	content, err := os.ReadFile(manifestPath)
	if err != nil {
		t.Fatal(err)
	}
	if string(content) == "" || !filepath.IsAbs(manifestPath) {
		t.Fatalf("manifest not written correctly: %q", manifestPath)
	}
}

func TestDefaultTimeoutSecondsScalesWithWordCount(t *testing.T) {
	if got := defaultTimeoutSeconds(20); got != 60 {
		t.Fatalf("defaultTimeoutSeconds(20) = %d, want 60", got)
	}
	if got := defaultTimeoutSeconds(100); got != 200 {
		t.Fatalf("defaultTimeoutSeconds(100) = %d, want 200", got)
	}
}

func TestChunkWordsSplitsIntoStableChunks(t *testing.T) {
	chunks := chunkWords([]string{"a", "b", "c", "d", "e"}, 2)
	if len(chunks) != 3 {
		t.Fatalf("len(chunks) = %d, want 3", len(chunks))
	}
	if chunks[0][0] != "a" || chunks[0][1] != "b" || chunks[2][0] != "e" {
		t.Fatalf("unexpected chunks: %#v", chunks)
	}
}

func TestValidateSpriteJobRejectsMissingOrIncompleteOutputs(t *testing.T) {
	out := t.TempDir()
	job := spriteJob{Level: "basic", Number: 1, BaseName: "basic-001", Words: []string{"about"}}
	if err := validateSpriteJob(out, job, "voice", "+0%"); err == nil {
		t.Fatal("expected missing files to be invalid")
	}
	manifest, err := buildSpriteManifest(job.Words, []wordBoundary{{OffsetTicks: 1, DurationTicks: 10, Text: "about"}}, "basic-001.mp3", "voice", "+0%")
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := writeSpriteOutputs(out, job.BaseName, []byte{1, 2, 3}, manifest); err != nil {
		t.Fatal(err)
	}
	if err := validateSpriteJob(out, job, "voice", "+0%"); err != nil {
		t.Fatalf("expected complete job to validate: %v", err)
	}
}

func TestBuildBatchIndexMapsWordsToSpriteClips(t *testing.T) {
	out := t.TempDir()
	job := spriteJob{Level: "basic", Number: 1, BaseName: "basic-001", Words: []string{"about"}}
	manifest, err := buildSpriteManifest(job.Words, []wordBoundary{{OffsetTicks: 100, DurationTicks: 100, Text: "about"}}, "basic-001.mp3", "voice", "+0%")
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := writeSpriteOutputs(out, job.BaseName, []byte{1, 2, 3}, manifest); err != nil {
		t.Fatal(err)
	}
	index, err := buildBatchIndex(out, []spriteJob{job}, "voice", "+0%", 100)
	if err != nil {
		t.Fatal(err)
	}
	if len(index.Entries) != 1 || index.Entries[0].Word != "about" || index.Entries[0].Sprite != "basic-001" {
		t.Fatalf("unexpected index: %#v", index)
	}
}

func TestBuildSpriteJobsKeepsLevelsSeparate(t *testing.T) {
	root := t.TempDir()
	lexiconDir := filepath.Join(root, "src", "data", "lexicon")
	if err := os.MkdirAll(lexiconDir, 0o755); err != nil {
		t.Fatal(err)
	}
	files := map[string]string{
		"basic.ts":                 "zoo|zoológico|n\napple|maçã|n\n",
		"basicExpansion.ts":        "",
		"intermediate.ts":          "middle|meio|n\n",
		"intermediateExpansion.ts": "",
		"advanced.ts":              "rare|raro|adj\n",
		"advancedExpansion.ts":     "",
	}
	for name, content := range files {
		if err := os.WriteFile(filepath.Join(lexiconDir, name), []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	jobs, err := buildSpriteJobs(root, []string{"basic", "intermediate", "advanced"}, 1)
	if err != nil {
		t.Fatal(err)
	}
	if len(jobs) != 4 {
		t.Fatalf("len(jobs) = %d, want 4", len(jobs))
	}
	if jobs[0].BaseName != "basic-001" || jobs[1].BaseName != "basic-002" || jobs[2].BaseName != "intermediate-001" {
		t.Fatalf("unexpected jobs: %#v", jobs)
	}
}
