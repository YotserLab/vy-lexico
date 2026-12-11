package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type spriteJob struct {
	Level    string
	Number   int
	BaseName string
	Words    []string
}

type batchIndexEntry struct {
	Word   string  `json:"word"`
	Level  string  `json:"level"`
	Sprite string  `json:"sprite"`
	Audio  string  `json:"audio"`
	Start  float64 `json:"start"`
	End    float64 `json:"end"`
}

type batchIndex struct {
	Version      int               `json:"version"`
	Voice        string            `json:"voice"`
	Rate         string            `json:"rate"`
	ChunkSize    int               `json:"chunkSize"`
	GeneratedAt  string            `json:"generatedAt"`
	TotalWords   int               `json:"totalWords"`
	TotalSprites int               `json:"totalSprites"`
	Entries      []batchIndexEntry `json:"entries"`
}

func chunkWords(words []string, size int) [][]string {
	if size <= 0 {
		return nil
	}
	chunks := make([][]string, 0, (len(words)+size-1)/size)
	for start := 0; start < len(words); start += size {
		end := start + size
		if end > len(words) {
			end = len(words)
		}
		chunks = append(chunks, words[start:end])
	}
	return chunks
}

func levelsForBatch(level string) ([]string, error) {
	switch level {
	case "all":
		return []string{"basic", "intermediate", "advanced"}, nil
	case "basic", "intermediate", "advanced":
		return []string{level}, nil
	default:
		return nil, fmt.Errorf("nível inválido %q: use basic, intermediate, advanced ou all", level)
	}
}

func buildSpriteJobs(root string, levels []string, chunkSize int) ([]spriteJob, error) {
	if chunkSize <= 0 {
		return nil, fmt.Errorf("tamanho do lote deve ser maior que zero")
	}
	jobs := make([]spriteJob, 0)
	for _, level := range levels {
		words, err := loadLexiconWords(root, level)
		if err != nil {
			return nil, err
		}
		for index, chunk := range chunkWords(words, chunkSize) {
			number := index + 1
			jobs = append(jobs, spriteJob{
				Level:    level,
				Number:   number,
				BaseName: fmt.Sprintf("%s-%03d", level, number),
				Words:    chunk,
			})
		}
	}
	return jobs, nil
}

func validateSpriteJob(outDir string, job spriteJob, voice, rate string) error {
	audioPath := filepath.Join(outDir, job.BaseName+".mp3")
	manifestPath := filepath.Join(outDir, job.BaseName+".json")
	audioInfo, err := os.Stat(audioPath)
	if err != nil {
		return fmt.Errorf("mp3 ausente: %w", err)
	}
	if audioInfo.Size() == 0 {
		return fmt.Errorf("mp3 vazio")
	}
	content, err := os.ReadFile(manifestPath)
	if err != nil {
		return fmt.Errorf("manifesto ausente: %w", err)
	}
	var manifest spriteManifest
	if err := json.Unmarshal(content, &manifest); err != nil {
		return fmt.Errorf("manifesto inválido: %w", err)
	}
	if manifest.Audio != job.BaseName+".mp3" {
		return fmt.Errorf("manifesto aponta para áudio %q", manifest.Audio)
	}
	if manifest.Voice != voice || manifest.Rate != rate {
		return fmt.Errorf("manifesto usa voz/rate %q/%q", manifest.Voice, manifest.Rate)
	}
	if len(manifest.Clips) != len(job.Words) {
		return fmt.Errorf("manifesto tem %d clips, esperado %d", len(manifest.Clips), len(job.Words))
	}
	previousEnd := 0.0
	for index, clip := range manifest.Clips {
		if clip.Word != job.Words[index] {
			return fmt.Errorf("clip %d é %q, esperado %q", index, clip.Word, job.Words[index])
		}
		if clip.Start < 0 || clip.End <= clip.Start {
			return fmt.Errorf("clip %d tem tempo inválido", index)
		}
		if index > 0 && clip.Start < previousEnd {
			return fmt.Errorf("clip %d sobrepõe clip anterior", index)
		}
		previousEnd = clip.End
	}
	return nil
}

func buildBatchIndex(outDir string, jobs []spriteJob, voice, rate string, chunkSize int) (batchIndex, error) {
	index := batchIndex{
		Version:   1,
		Voice:     voice,
		Rate:      rate,
		ChunkSize: chunkSize,
		Entries:   make([]batchIndexEntry, 0),
	}
	for _, job := range jobs {
		// AUD-R12: o índice só inclui sprites previamente validados e completos
		if err := validateSpriteJob(outDir, job, voice, rate); err != nil {
			return batchIndex{}, fmt.Errorf("%s inválido: %w", job.BaseName, err)
		}
		content, err := os.ReadFile(filepath.Join(outDir, job.BaseName+".json"))
		if err != nil {
			return batchIndex{}, err
		}
		var manifest spriteManifest
		if err := json.Unmarshal(content, &manifest); err != nil {
			return batchIndex{}, err
		}
		for _, clip := range manifest.Clips {
			index.Entries = append(index.Entries, batchIndexEntry{
				Word:   clip.Word,
				Level:  job.Level,
				Sprite: job.BaseName,
				Audio:  manifest.Audio,
				Start:  clip.Start,
				End:    clip.End,
			})
		}
	}
	index.TotalWords = len(index.Entries)
	index.TotalSprites = len(jobs)
	index.GeneratedAt = time.Now().UTC().Format(time.RFC3339)
	return index, nil
}

func writeBatchIndex(outDir string, index batchIndex) (string, error) {
	if err := os.MkdirAll(outDir, 0o755); err != nil {
		return "", err
	}
	path := filepath.Join(outDir, "index.json")
	content, err := json.MarshalIndent(index, "", "  ")
	if err != nil {
		return "", err
	}
	content = append(content, '\n')
	if err := os.WriteFile(path, content, 0o644); err != nil {
		return "", err
	}
	abs, err := filepath.Abs(path)
	if err != nil {
		return "", err
	}
	return abs, nil
}

func processSpriteJob(outDir string, job spriteJob, voice, rateLabel string, timeoutSeconds, retries int) error {
	// AUD-R12: sprites completos são preservados para retomada incremental do batch
	if err := validateSpriteJob(outDir, job, voice, rateLabel); err == nil {
		fmt.Printf("[skip] %s já está completo\n", job.BaseName)
		return nil
	}
	var lastErr error
	for attempt := 1; attempt <= retries+1; attempt++ {
		started := time.Now()
		ctx, cancel := context.WithTimeout(context.Background(), time.Duration(timeoutSeconds)*time.Second)
		result, err := synthesizeSprite(ctx, job.Words, voice, rateLabel)
		cancel()
		if err == nil {
			var manifest spriteManifest
			manifest, err = buildSpriteManifest(job.Words, result.Boundaries, job.BaseName+".mp3", voice, rateLabel)
			if err == nil {
				_, _, err = writeSpriteOutputs(outDir, job.BaseName, result.Audio, manifest)
			}
			if err == nil {
				err = validateSpriteJob(outDir, job, voice, rateLabel)
			}
		}
		if err == nil {
			fmt.Printf("[ok] %s: %d palavras em %s\n", job.BaseName, len(job.Words), time.Since(started).Round(time.Second))
			return nil
		}
		lastErr = err
		if attempt <= retries {
			wait := time.Duration(attempt*5) * time.Second
			fmt.Printf("[retry] %s tentativa %d falhou: %v; aguardando %s\n", job.BaseName, attempt, err, wait)
			time.Sleep(wait)
		}
	}
	return fmt.Errorf("%s falhou após %d tentativas: %w", job.BaseName, retries+1, lastErr)
}

func runBatch(root, outDir, level, voice, rateLabel string, chunkSize, workers, timeoutSeconds, retries int) error {
	levels, err := levelsForBatch(level)
	if err != nil {
		return err
	}
	jobs, err := buildSpriteJobs(root, levels, chunkSize)
	if err != nil {
		return err
	}
	if len(jobs) == 0 {
		return fmt.Errorf("nenhum sprite para gerar")
	}
	if workers <= 0 {
		return fmt.Errorf("-workers deve ser maior que zero")
	}
	if retries < 0 {
		return fmt.Errorf("-retries não pode ser negativo")
	}
	if timeoutSeconds == 0 {
		timeoutSeconds = defaultTimeoutSeconds(chunkSize)
	}

	totalWords := 0
	for _, job := range jobs {
		totalWords += len(job.Words)
	}
	fmt.Printf("Iniciando batch: %d sprites, %d palavras, %d workers, timeout %ds por sprite.\n", len(jobs), totalWords, workers, timeoutSeconds)

	jobChannel := make(chan spriteJob)
	resultChannel := make(chan error, len(jobs))
	var wg sync.WaitGroup
	for worker := 0; worker < workers; worker++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for job := range jobChannel {
				resultChannel <- processSpriteJob(outDir, job, voice, rateLabel, timeoutSeconds, retries)
			}
		}()
	}
	go func() {
		for _, job := range jobs {
			jobChannel <- job
		}
		close(jobChannel)
	}()
	wg.Wait()
	close(resultChannel)

	failures := make([]error, 0)
	for err := range resultChannel {
		if err != nil {
			failures = append(failures, err)
		}
	}
	if len(failures) > 0 {
		messages := make([]string, len(failures))
		for index, failure := range failures {
			messages[index] = failure.Error()
		}
		return fmt.Errorf("%d sprites falharam:\n%s", len(failures), strings.Join(messages, "\n"))
	}

	index, err := buildBatchIndex(outDir, jobs, voice, rateLabel, chunkSize)
	if err != nil {
		return err
	}
	indexPath, err := writeBatchIndex(outDir, index)
	if err != nil {
		return err
	}
	fmt.Printf("Batch concluído: %d sprites, %d palavras.\n", index.TotalSprites, index.TotalWords)
	fmt.Printf("Índice: %s\n", indexPath)
	return nil
}
