package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

func normalizeRatePercent(raw string) int {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return -5
	}
	var parsed float64
	var err error
	if strings.HasSuffix(trimmed, "%") {
		parsed, err = strconv.ParseFloat(strings.TrimSuffix(trimmed, "%"), 64)
		if err != nil {
			return -5
		}
		return clampRate(int(math.Round(parsed)))
	}
	parsed, err = strconv.ParseFloat(trimmed, 64)
	if err != nil {
		return -5
	}
	if parsed >= 0.5 && parsed <= 1.5 {
		return clampRate(int(math.Round((parsed - 1) * 100)))
	}
	return clampRate(int(math.Round(parsed)))
}

func clampRate(value int) int {
	if value < -30 {
		return -30
	}
	if value > 30 {
		return 30
	}
	return value
}

func formatSSMLRate(ratePercent int) string {
	if ratePercent >= 0 {
		return fmt.Sprintf("+%d%%", ratePercent)
	}
	return fmt.Sprintf("%d%%", ratePercent)
}

func defaultTimeoutSeconds(count int) int {
	if count*2 > 60 {
		return count * 2
	}
	return 60
}

func findProjectRoot(start string) (string, error) {
	if start == "" {
		cwd, err := os.Getwd()
		if err != nil {
			return "", err
		}
		start = cwd
	}
	current, err := filepath.Abs(start)
	if err != nil {
		return "", err
	}
	for {
		candidate := filepath.Join(current, "src", "data", "lexicon")
		if info, err := os.Stat(candidate); err == nil && info.IsDir() {
			return current, nil
		}
		parent := filepath.Dir(current)
		if parent == current {
			return "", fmt.Errorf("não encontrei src/data/lexicon subindo a partir de %s", start)
		}
		current = parent
	}
}

func writeSpriteOutputs(outDir, baseName string, audio []byte, manifest spriteManifest) (string, string, error) {
	if err := os.MkdirAll(outDir, 0o755); err != nil {
		return "", "", err
	}
	audioPath := filepath.Join(outDir, baseName+".mp3")
	manifestPath := filepath.Join(outDir, baseName+".json")
	if err := os.WriteFile(audioPath, audio, 0o644); err != nil {
		return "", "", fmt.Errorf("escrever mp3: %w", err)
	}
	manifestBytes, err := json.MarshalIndent(manifest, "", "  ")
	if err != nil {
		return "", "", fmt.Errorf("serializar manifesto: %w", err)
	}
	manifestBytes = append(manifestBytes, '\n')
	if err := os.WriteFile(manifestPath, manifestBytes, 0o644); err != nil {
		return "", "", fmt.Errorf("escrever manifesto: %w", err)
	}
	absAudio, err := filepath.Abs(audioPath)
	if err != nil {
		return "", "", err
	}
	absManifest, err := filepath.Abs(manifestPath)
	if err != nil {
		return "", "", err
	}
	return absAudio, absManifest, nil
}

func run() error {
	var count int
	var level string
	var outDir string
	var voice string
	var rate string
	var rootFlag string
	var timeoutSeconds int
	var batch bool
	var workers int
	var retries int

	flag.IntVar(&count, "n", 20, "quantidade de palavras no sprite")
	flag.StringVar(&level, "level", "basic", "nível do léxico: basic, intermediate, advanced ou all")
	flag.StringVar(&outDir, "out", "audio", "pasta de saída")
	flag.StringVar(&voice, "voice", "en-US-AvaMultilingualNeural", "voz Edge TTS")
	flag.StringVar(&rate, "rate", "0.95", "velocidade: multiplicador (0.95) ou percentual (-5%)")
	flag.StringVar(&rootFlag, "root", "", "raiz do projeto; detectada automaticamente quando vazio")
	flag.IntVar(&timeoutSeconds, "timeout", 0, "timeout total da síntese em segundos; 0 escolhe automaticamente pelo número de palavras")
	flag.BoolVar(&batch, "batch", false, "gera todos os sprites do nível em lotes de -n palavras")
	flag.IntVar(&workers, "workers", 1, "quantidade de sínteses paralelas no modo batch")
	flag.IntVar(&retries, "retries", 2, "quantidade de novas tentativas por sprite após falha")
	flag.Parse()

	if count <= 0 {
		return fmt.Errorf("-n deve ser maior que zero")
	}
	if timeoutSeconds < 0 {
		return fmt.Errorf("-timeout não pode ser negativo")
	}
	if timeoutSeconds == 0 {
		timeoutSeconds = defaultTimeoutSeconds(count)
	}
	root := rootFlag
	if root == "" {
		detected, err := findProjectRoot("")
		if err != nil {
			return err
		}
		root = detected
	} else {
		abs, err := filepath.Abs(root)
		if err != nil {
			return err
		}
		root = abs
	}

	words, err := loadLexiconWords(root, level)
	if err != nil {
		return err
	}
	rateLabel := formatSSMLRate(normalizeRatePercent(rate))
	if batch {
		return runBatch(root, outDir, level, voice, rateLabel, count, workers, timeoutSeconds, retries)
	}
	if count > len(words) {
		return fmt.Errorf("solicitadas %d palavras, mas o léxico %s tem %d", count, level, len(words))
	}
	selected := words[:count]

	ctx, cancel := context.WithTimeout(context.Background(), time.Duration(timeoutSeconds)*time.Second)
	defer cancel()

	result, err := synthesizeSprite(ctx, selected, voice, rateLabel)
	if err != nil {
		return err
	}

	baseName := fmt.Sprintf("%s-001", level)
	manifest, err := buildSpriteManifest(selected, result.Boundaries, baseName+".mp3", voice, rateLabel)
	if err != nil {
		return err
	}
	audioPath, manifestPath, err := writeSpriteOutputs(outDir, baseName, result.Audio, manifest)
	if err != nil {
		return err
	}

	fmt.Printf("Sprite gerado com %d palavras (%d bytes de áudio).\n", len(selected), len(result.Audio))
	fmt.Printf("Áudio: %s\n", audioPath)
	fmt.Printf("Manifesto: %s\n", manifestPath)
	return nil
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintf(os.Stderr, "erro: %v\n", err)
		os.Exit(1)
	}
}
